use pyo3::prelude::*;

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
    py.allow_threads(|| {
        let mut out = Vec::new();
        scan_ascii(data, min_len, &mut out);
        scan_utf16(data, min_len, &mut out);
        out
    })
}

#[pymodule]
fn iris_rs(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(strings, m)?)?;
    Ok(())
}
