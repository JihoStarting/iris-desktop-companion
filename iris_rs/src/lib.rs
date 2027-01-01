use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use pyo3::types::PyBytes;
use ruzstd::decoding::{BlockDecodingStrategy, FrameDecoder};
use std::collections::HashSet;
use std::panic::catch_unwind;
use std::time::Instant;

mod tools;

#[inline]
fn printable(b: u8) -> bool {
    (0x20..=0x7e).contains(&b)
}

/// Setara dengan _ASCII = rb"[\x20-\x7e]{N,}" lalu decode("ascii"). Tab TIDAK ikut.
fn scan_ascii(d: &[u8], min_len: usize, out: &mut Vec<String>) {
    let mut start: Option<usize> = None;
    for (i, &b) in d.iter().enumerate() {
        if printable(b) {
            if start.is_none() {
                start = Some(i);
            }
        } else if let Some(s) = start.take() {
            if i - s >= min_len {
                out.push(String::from_utf8_lossy(&d[s..i]).into_owned());
            }
        }
    }
    if let Some(s) = start {
        if d.len() - s >= min_len {
            out.push(String::from_utf8_lossy(&d[s..]).into_owned());
        }
    }
}

/// Setara dengan _UTF16 = rb"(?:[\x20-\x7e]\x00){N,}" lalu decode("utf-16le").
/// Dipindai dari setiap offset (genap maupun ganjil), tanpa tumpang tindih, seperti re.findall.
fn scan_utf16(d: &[u8], min_len: usize, out: &mut Vec<String>) {
    let n = d.len();
    let mut i = 0;
    while i + 1 < n {
        let mut k = 0;
        while i + 2 * k + 1 < n && printable(d[i + 2 * k]) && d[i + 2 * k + 1] == 0 {
            k += 1;
        }
        if k >= min_len {
            let s: String = (0..k).map(|j| d[i + 2 * j] as char).collect();
            out.push(s);
            i += 2 * k;
        } else {
            i += 1;
        }
    }
}

/// strings(data: bytes, min_len: int = 6) -> list[str]
/// Urutan sama dengan _strings Python: semua ASCII dulu, lalu semua UTF-16LE.
#[pyfunction]
#[pyo3(signature = (data, min_len=6))]
fn strings(py: Python<'_>, data: &[u8], min_len: usize) -> Vec<String> {
    py.detach(|| {
        let mut out = Vec::new();
        scan_ascii(data, min_len, &mut out);
        scan_utf16(data, min_len, &mut out);
        out
    })
}

/// entropy(data: bytes) -> float
/// Entropi Shannon per byte (bit/byte, 0..8). Rumus sama dengan _entropy Python:
/// -sum(p * log2(p)). Selisih hanya di urutan penjumlahan (~1e-15), tidak memengaruhi ambang seperti > 7,2.
#[pyfunction]
fn entropy(py: Python<'_>, data: &[u8]) -> f64 {
    py.detach(|| {
        if data.is_empty() {
            return 0.0;
        }
        // 4 tabel hitung terpisah supaya CPU tidak menunggu penulisan ke sel yang sama
        let mut t = [[0u64; 256]; 4];
        let mut chunks = data.chunks_exact(4);
        for c in &mut chunks {
            t[0][c[0] as usize] += 1;
            t[1][c[1] as usize] += 1;
            t[2][c[2] as usize] += 1;
            t[3][c[3] as usize] += 1;
        }
        for &b in chunks.remainder() {
            t[0][b as usize] += 1;
        }
        let n = data.len() as f64;
        let mut h = 0.0f64;
        for i in 0..256 {
            let v = t[0][i] + t[1][i] + t[2][i] + t[3][i];
            if v > 0 {
                let p = v as f64 / n;
                h += p * p.log2();
            }
        }
        -h
    })
}

/// add_diff(data: bytes) -> bytes
/// Setara dengan bytes((b - a) & 255 for a, b in zip(data, data[1:])): selisih antar-byte, panjang len(data) - 1.
/// Dipakai pemburu ADD di _xor_hunt.
#[pyfunction]
fn add_diff<'py>(py: Python<'py>, data: &[u8]) -> Bound<'py, PyBytes> {
    let out: Vec<u8> = py.detach(|| data.windows(2).map(|w| w[1].wrapping_sub(w[0])).collect());
    PyBytes::new(py, &out)
}

/// u32_hits(code: bytes, vals: set[int]) -> list[tuple[int, int]]
/// Setara dengan [(i, w) for i, w in enumerate(struct.unpack("<%dI" % (len(code) // 4), code[:len(code) // 4 * 4])) if w in vals].
/// i = indeks kata 4-byte (bukan offset byte). Urutan naik, sama dengan perulangan Python.
#[pyfunction]
fn u32_hits(py: Python<'_>, code: &[u8], vals: HashSet<u32>) -> Vec<(usize, u32)> {
    py.detach(|| {
        code.chunks_exact(4)
            .enumerate()
            .filter_map(|(i, c)| {
                let w = u32::from_le_bytes([c[0], c[1], c[2], c[3]]);
                if vals.contains(&w) { Some((i, w)) } else { None }
            })
            .collect()
    })
}

/// u32_find(data: bytes, vals: set[int]) -> list[tuple[int, int]]
/// Cari nilai 4-byte (little-endian) dari vals di SEMUA offset byte, tanpa tumpang tindih.
/// Setara dengan re.finditer atas alternasi literal struct.pack("<I", v). Hasil: (offset byte, nilai).
#[pyfunction]
fn u32_find(py: Python<'_>, data: &[u8], vals: HashSet<u32>) -> Vec<(usize, u32)> {
    py.detach(|| {
        // saringan cepat: dua byte pertama; kebanyakan offset gugur di sini tanpa hashing
        let mut pre = vec![false; 1 << 16];
        for v in &vals {
            pre[(*v & 0xFFFF) as usize] = true;
        }
        let mut out = Vec::new();
        let mut i = 0;
        while i + 4 <= data.len() {
            if pre[u16::from_le_bytes([data[i], data[i + 1]]) as usize] {
                let w = u32::from_le_bytes([data[i], data[i + 1], data[i + 2], data[i + 3]]);
                if vals.contains(&w) {
                    out.push((i, w));
                    i += 4;
                    continue;
                }
            }
            i += 1;
        }
        out
    })
}

/// lz4_block(data: bytes, usize: int) -> bytes | None
/// Satu blok LZ4 mentah. None bila rusak; pemanggil lalu memakai versi Python agar pesan galatnya sama.
fn lz4_inner(s: &[u8], size: usize) -> Option<Vec<u8>> {
    fn ext(s: &[u8], i: &mut usize, mut v: usize) -> Option<usize> {
        if v == 15 {
            loop {
                let b = *s.get(*i)?;
                *i += 1;
                v = v.checked_add(b as usize)?;
                if b != 255 {
                    break;
                }
            }
        }
        Some(v)
    }
    let mut out = Vec::new();
    let mut i = 0;
    while i < s.len() {
        let tok = s[i];
        i += 1;
        let ll = ext(s, &mut i, (tok >> 4) as usize)?;
        if ll > size - out.len() {
            return None;
        }
        out.extend_from_slice(s.get(i..i.checked_add(ll)?)?);
        i += ll;
        if i >= s.len() {
            break;
        }
        let off = *s.get(i)? as usize | (*s.get(i + 1)? as usize) << 8;
        i += 2;
        if off == 0 || off > out.len() {
            return None;
        }
        let ml = ext(s, &mut i, (tok & 15) as usize)?.checked_add(4)?;
        if ml > size - out.len() {
            return None;
        }
        let st = out.len() - off;
        for k in 0..ml {
            let b = out[st + k];
            out.push(b);
        }
    }
    (out.len() == size).then_some(out)
}

#[pyfunction]
fn lz4_block<'py>(py: Python<'py>, data: &[u8], usize_: usize) -> Option<Bound<'py, PyBytes>> {
    py.detach(|| lz4_inner(data, usize_)).map(|o| PyBytes::new(py, &o))
}

fn rgb565(v: u16) -> [u32; 3] {
    let v = v as u32;
    [((v >> 11) & 31) * 255 / 31, ((v >> 5) & 63) * 255 / 63, (v & 31) * 255 / 31]
}

/// Tulis satu blok 4x4 ke gambar RGBA, buang piksel di luar tepi.
fn put_block(out: &mut [u8], w: usize, h: usize, bx: usize, by: usize, px: &[[u8; 4]; 16]) {
    for (i, p) in px.iter().enumerate() {
        let (x, y) = (bx * 4 + (i & 3), by * 4 + (i >> 2));
        if x < w && y < h {
            let o = (y * w + x) * 4;
            out[o..o + 4].copy_from_slice(p);
        }
    }
}

/// Ukuran data blok dan keluaran; galat bila data terpotong.
fn block_setup(len: usize, off: usize, w: usize, h: usize, bs: usize) -> PyResult<(usize, usize, usize)> {
    let (bw, bh) = (w.div_ceil(4), h.div_ceil(4));
    let need = bw.checked_mul(bh).and_then(|n| n.checked_mul(bs)).and_then(|n| n.checked_add(off));
    let size = w.checked_mul(h).and_then(|n| n.checked_mul(4));
    match (need, size) {
        (Some(n), Some(s)) if n <= len && s <= 1 << 30 => Ok((bw, bh, s)),
        _ => Err(PyValueError::new_err("data DDS terpotong")),
    }
}

/// dxt_decode(d, off, w, h, kind) -> bytes RGBA. kind: 1 = DXT1, 3 = DXT3, 5 = DXT5.
#[pyfunction]
fn dxt_decode<'py>(py: Python<'py>, d: &[u8], off: usize, w: usize, h: usize, kind: u8) -> PyResult<Bound<'py, PyBytes>> {
    let bs = if kind == 1 { 8 } else { 16 };
    let (bw, bh, size) = block_setup(d.len(), off, w, h, bs)?;
    let out = py.detach(|| {
        let mut out = vec![0u8; size];
        for by in 0..bh {
            for bx in 0..bw {
                let p = off + (by * bw + bx) * bs;
                let b = &d[p..p + bs];
                let cb = &b[bs - 8..];
                let (c0, c1) = (u16::from_le_bytes([cb[0], cb[1]]), u16::from_le_bytes([cb[2], cb[3]]));
                let (r0, r1) = (rgb565(c0), rgb565(c1));
                let mix = |a: u32, c: u32, div: u32| -> [u8; 4] {
                    let f = |k: usize| ((a * r0[k] + c * r1[k]) / div) as u8;
                    [f(0), f(1), f(2), 255]
                };
                let pal = if c0 > c1 || kind != 1 {
                    [mix(1, 0, 1), mix(0, 1, 1), mix(2, 1, 3), mix(1, 2, 3)]
                } else {
                    [mix(1, 0, 1), mix(0, 1, 1), mix(1, 1, 2), [0; 4]]
                };
                let idx = u32::from_le_bytes([cb[4], cb[5], cb[6], cb[7]]);
                let mut px = [[0u8; 4]; 16];
                for i in 0..16 {
                    px[i] = pal[((idx >> (2 * i)) & 3) as usize];
                }
                if kind == 3 {
                    let av = u64::from_le_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]);
                    for i in 0..16 {
                        px[i][3] = ((av >> (4 * i)) & 15) as u8 * 17;
                    }
                } else if kind == 5 {
                    let (a0, a1) = (b[0] as u32, b[1] as u32);
                    let mut ap = [a0, a1, 0, 0, 0, 0, 0, 255];
                    if a0 > a1 {
                        for i in 0..6 {
                            ap[2 + i as usize] = ((6 - i) * a0 + (1 + i) * a1) / 7;
                        }
                    } else {
                        for i in 0..4 {
                            ap[2 + i as usize] = ((4 - i) * a0 + (1 + i) * a1) / 5;
                        }
                    }
                    let mut ab = 0u64;
                    for k in 0..6 {
                        ab |= (b[2 + k] as u64) << (8 * k);
                    }
                    for i in 0..16 {
                        px[i][3] = ap[((ab >> (3 * i)) & 7) as usize] as u8;
                    }
                }
                put_block(&mut out, w, h, bx, by, &px);
            }
        }
        out
    });
    Ok(PyBytes::new(py, &out))
}

fn bc4_values(b: &[u8], signed: bool) -> [u8; 16] {
    let mut pal = [0u8; 8];
    if signed {
        let (e0, e1) = ((b[0] as i8 as i32).max(-127), (b[1] as i8 as i32).max(-127));
        let mut v = [e0 as f64, e1 as f64, 0.0, 0.0, 0.0, 0.0, -127.0, 127.0];
        let n = if e0 > e1 { 7 } else { 5 };
        for k in 1..n {
            v[1 + k as usize] = ((n - k) * e0 + k * e1) as f64 / n as f64;
        }
        for i in 0..8 {
            pal[i] = ((v[i] / 127.0 * 0.5 + 0.5) * 255.0).round_ties_even().clamp(0.0, 255.0) as u8;
        }
    } else {
        let (e0, e1) = (b[0] as u32, b[1] as u32);
        let mut v = [e0, e1, 0, 0, 0, 0, 0, 255];
        let (n, half) = if e0 > e1 { (7, 3) } else { (5, 2) };
        for k in 1..n {
            v[1 + k as usize] = ((n - k) * e0 + k * e1 + half) / n;
        }
        for i in 0..8 {
            pal[i] = v[i] as u8;
        }
    }
    let mut bits = 0u64;
    for k in 0..6 {
        bits |= (b[2 + k] as u64) << (8 * k);
    }
    let mut out = [0u8; 16];
    for i in 0..16 {
        out[i] = pal[((bits >> (3 * i)) & 7) as usize];
    }
    out
}

/// bc45_decode(d, off, w, h, two, signed) -> bytes RGBA (BC4 abu-abu, BC5 peta normal).
#[pyfunction]
fn bc45_decode<'py>(py: Python<'py>, d: &[u8], off: usize, w: usize, h: usize, two: bool, signed: bool) -> PyResult<Bound<'py, PyBytes>> {
    let bs = if two { 16 } else { 8 };
    let (bw, bh, size) = block_setup(d.len(), off, w, h, bs)?;
    let out = py.detach(|| {
        let mut out = vec![0u8; size];
        for by in 0..bh {
            for bx in 0..bw {
                let p = off + (by * bw + bx) * bs;
                let r = bc4_values(&d[p..p + 8], signed);
                let g = if two { bc4_values(&d[p + 8..p + 16], signed) } else { r };
                let mut px = [[0u8; 4]; 16];
                for i in 0..16 {
                    px[i] = if two {
                        let (nx, ny) = (r[i] as f64 / 127.5 - 1.0, g[i] as f64 / 127.5 - 1.0);
                        let z = 1.0 - nx * nx - ny * ny;
                        let bl = (if z > 0.0 { z.sqrt() } else { 0.0 }) * 127.5 + 127.5;
                        [r[i], g[i], bl.round_ties_even().clamp(0.0, 255.0) as u8, 255]
                    } else {
                        [r[i], r[i], r[i], 255]
                    };
                }
                put_block(&mut out, w, h, bx, by, &px);
            }
        }
        out
    });
    Ok(PyBytes::new(py, &out))
}

/// zstd_frame(data, max_out, seconds, verify) -> (byte_terpakai, keluaran) | None
/// Satu frame Zstd tanpa dictionary, didekode ruzstd. None bila apa pun tidak beres (rusak, melebihi batas,
/// waktu habis, panik); pemanggil lalu memakai dekoder Python agar batas dan pesan galatnya tetap berlaku.
fn zstd_inner(data: &[u8], max_out: usize, seconds: f64, verify: bool) -> Option<(usize, Vec<u8>)> {
    let t0 = Instant::now();
    let mut src = data;
    let mut dec = FrameDecoder::new();
    dec.init(&mut src).ok()?;
    let mut out = Vec::new();
    while !dec.is_finished() {
        dec.decode_blocks(&mut src, BlockDecodingStrategy::UptoBlocks(1)).ok()?;
        if let Some(chunk) = dec.collect() {
            out.extend_from_slice(&chunk);
        }
        if out.len() > max_out || t0.elapsed().as_secs_f64() > seconds {
            return None;
        }
    }
    if let Some(chunk) = dec.collect() {
        out.extend_from_slice(&chunk);
    }
    if out.len() > max_out {
        return None;
    }
    if verify {
        if let Some(want) = dec.get_checksum_from_data() {
            if dec.get_calculated_checksum() != Some(want) {
                return None;
            }
        }
    }
    Some((data.len() - src.len(), out))
}

#[pyfunction]
fn zstd_frame<'py>(py: Python<'py>, data: &[u8], max_out: usize, seconds: f64, verify: bool) -> Option<(usize, Bound<'py, PyBytes>)> {
    py.detach(|| catch_unwind(|| zstd_inner(data, max_out, seconds, verify)).ok().flatten())
        .map(|(used, out)| (used, PyBytes::new(py, &out)))
}

/// spamsum(data: bytes, bs: int) -> (bytes, bytes)
/// Port persis _spamsum (p10_ctph.py), hash fuzzy gaya ssdeep. Mengembalikan INDEKS 0..63 (bukan huruf),
/// dua deret: digest blok bs dan blok 2*bs. Python memetakannya lewat _B64C.
#[pyfunction]
fn spamsum<'py>(py: Python<'py>, data: &[u8], bs: u64) -> PyResult<(Bound<'py, PyBytes>, Bound<'py, PyBytes>)> {
    if bs == 0 {
        return Err(PyValueError::new_err("bs harus > 0"));
    }
    let (s1, s2) = py.detach(|| {
        const INIT: u32 = 0x2802_1967;
        const PRIME: u32 = 0x0100_0193;
        let (mut h1, mut h2, mut h3) = (0u32, 0u32, 0u32);
        let mut win = [0u32; 7];
        let mut n = 0usize; // sama dengan n % 7 di Python
        let (mut bh1, mut bh2) = (INIT, INIT);
        let (mut s1, mut s2): (Vec<u8>, Vec<u8>) = (Vec::new(), Vec::new());
        let b2 = bs * 2;
        let mut r = 0u32;
        for &cb in data {
            let c = cb as u32;
            bh1 = bh1.wrapping_mul(PRIME) ^ c;
            bh2 = bh2.wrapping_mul(PRIME) ^ c;
            h2 = h2.wrapping_sub(h1).wrapping_add(7 * c); // h2 dihitung dari h1 LAMA, seperti di Python
            h1 = h1.wrapping_add(c).wrapping_sub(win[n]);
            win[n] = c;
            n += 1;
            if n == 7 {
                n = 0;
            }
            h3 = (h3 << 5) ^ c;
            r = h1.wrapping_add(h2).wrapping_add(h3);
            let r64 = r as u64;
            if r64 % bs == bs - 1 && s1.len() < 63 {
                s1.push((bh1 & 63) as u8);
                bh1 = INIT;
            }
            if r64 % b2 == b2 - 1 && s2.len() < 31 {
                s2.push((bh2 & 63) as u8);
                bh2 = INIT;
            }
        }
        if r != 0 {
            s1.push((bh1 & 63) as u8);
            s2.push((bh2 & 63) as u8);
        }
        (s1, s2)
    });
    Ok((PyBytes::new(py, &s1), PyBytes::new(py, &s2)))
}

#[pymodule]
fn iris_rs(m: &Bound<'_, PyModule>) -> PyResult<()> {
    tools::register(m)?;
    m.add_function(wrap_pyfunction!(strings, m)?)?;
    m.add_function(wrap_pyfunction!(entropy, m)?)?;
    m.add_function(wrap_pyfunction!(add_diff, m)?)?;
    m.add_function(wrap_pyfunction!(u32_hits, m)?)?;
    m.add_function(wrap_pyfunction!(spamsum, m)?)?;
    m.add_function(wrap_pyfunction!(u32_find, m)?)?;
    m.add_function(wrap_pyfunction!(zstd_frame, m)?)?;
    m.add_function(wrap_pyfunction!(lz4_block, m)?)?;
    m.add_function(wrap_pyfunction!(dxt_decode, m)?)?;
    m.add_function(wrap_pyfunction!(bc45_decode, m)?)?;
    Ok(())
}
