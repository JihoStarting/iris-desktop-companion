// Alat tambahan Iris: cari file, ringkasan proses, kenali format file.
// by: KangJiho
use ignore::{WalkBuilder, WalkState};
use pyo3::prelude::*;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};

const SKIP: [&str; 6] = ["node_modules", ".git", "target", "__pycache__", "AppData", "$RECYCLE.BIN"];

/// find_files(root, query, limit, seconds) -> (path, terpotong)
/// Semua kata di query harus ada di nama file (tanpa beda huruf besar/kecil).
#[pyfunction]
fn find_files(py: Python<'_>, root: String, query: String, limit: usize, seconds: f64) -> (Vec<String>, bool) {
    py.detach(|| {
        let words: Vec<String> = query.to_lowercase().split_whitespace().map(str::to_owned).collect();
        if words.is_empty() || limit == 0 {
            return (Vec::new(), false);
        }
        let end = Instant::now() + Duration::from_secs_f64(seconds.clamp(0.1, 60.0));
        let (found, cut) = (Mutex::new(Vec::new()), AtomicBool::new(false));
        WalkBuilder::new(root)
            .standard_filters(false)
            .follow_links(false)
            .filter_entry(|e| !e.file_name().to_str().is_some_and(|n| SKIP.contains(&n)))
            .build_parallel()
            .run(|| {
                Box::new(|entry| {
                    if Instant::now() > end {
                        cut.store(true, Ordering::Relaxed);
                        return WalkState::Quit;
                    }
                    let Ok(e) = entry else { return WalkState::Continue };
                    if !e.file_type().is_some_and(|t| t.is_file()) {
                        return WalkState::Continue;
                    }
                    let name = e.file_name().to_string_lossy().to_lowercase();
                    if words.iter().all(|w| name.contains(w)) {
                        let mut f = found.lock().unwrap();
                        if f.len() >= limit {
                            cut.store(true, Ordering::Relaxed);
                            return WalkState::Quit;
                        }
                        f.push(e.path().to_string_lossy().into_owned());
                    }
                    WalkState::Continue
                })
            });
        let mut out = found.into_inner().unwrap();
        out.sort();
        (out, cut.load(Ordering::Relaxed))
    })
}

/// top_processes(n) -> (ram_terpakai, ram_total, [(nama, byte, jumlah_proses)]), digabung per nama.
#[pyfunction]
fn top_processes(py: Python<'_>, n: usize) -> (u64, u64, Vec<(String, u64, u32)>) {
    py.detach(|| {
        let mut sys = System::new();
        sys.refresh_memory();
        sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_memory().without_tasks());
        let mut by_name = std::collections::HashMap::<String, (u64, u32)>::new();
        for p in sys.processes().values().filter(|p| p.thread_kind().is_none()) {
            let v = by_name.entry(p.name().to_string_lossy().into_owned()).or_default();
            v.0 += p.memory();
            v.1 += 1;
        }
        let mut list: Vec<_> = by_name.into_iter().map(|(k, v)| (k, v.0, v.1)).collect();
        list.sort_by(|a, b| b.1.cmp(&a.1));
        list.truncate(n);
        (sys.used_memory(), sys.total_memory(), list)
    })
}

/// dir_sizes(root, seconds) -> ([(isi_teratas, byte)], terpotong): ukuran tiap file/folder langsung di bawah root.
#[pyfunction]
fn dir_sizes(py: Python<'_>, root: String, seconds: f64) -> (Vec<(String, u64)>, bool) {
    py.detach(|| {
        let end = Instant::now() + Duration::from_secs_f64(seconds.clamp(0.1, 120.0));
        let (total, cut) = (Mutex::new(std::collections::HashMap::<String, u64>::new()), AtomicBool::new(false));
        let base = std::path::Path::new(&root);
        WalkBuilder::new(base).standard_filters(false).follow_links(false).build_parallel().run(|| {
            Box::new(|entry| {
                if Instant::now() > end {
                    cut.store(true, Ordering::Relaxed);
                    return WalkState::Quit;
                }
                let Ok(e) = entry else { return WalkState::Continue };
                if e.file_type().is_some_and(|t| t.is_file()) {
                    let top = e.path().strip_prefix(base).ok().and_then(|p| p.components().next());
                    if let (Some(top), Ok(meta)) = (top, e.metadata()) {
                        *total.lock().unwrap().entry(top.as_os_str().to_string_lossy().into_owned()).or_default() += meta.len();
                    }
                }
                WalkState::Continue
            })
        });
        let mut list: Vec<_> = total.into_inner().unwrap().into_iter().collect();
        list.sort_by(|a, b| b.1.cmp(&a.1));
        list.truncate(10);
        (list, cut.load(Ordering::Relaxed))
    })
}

const TEXT_EXT: [&str; 16] = ["py", "rs", "js", "ts", "json", "html", "css", "md", "txt", "toml", "yaml", "yml", "cs", "ps1", "bat", "csv"];

/// grep_files(root, query, limit, seconds) -> ([(path, baris, isi)], terpotong). File .env tidak pernah dibaca.
#[pyfunction]
fn grep_files(py: Python<'_>, root: String, query: String, limit: usize, seconds: f64) -> (Vec<(String, usize, String)>, bool) {
    py.detach(|| {
        let needle = query.to_lowercase();
        if needle.is_empty() || limit == 0 {
            return (Vec::new(), false);
        }
        let end = Instant::now() + Duration::from_secs_f64(seconds.clamp(0.1, 60.0));
        let (found, cut) = (Mutex::new(Vec::new()), AtomicBool::new(false));
        WalkBuilder::new(root)
            .standard_filters(false)
            .follow_links(false)
            .filter_entry(|e| !e.file_name().to_str().is_some_and(|n| SKIP.contains(&n) || n == ".venv" || n.starts_with(".env")))
            .build_parallel()
            .run(|| {
                Box::new(|entry| {
                    if Instant::now() > end {
                        cut.store(true, Ordering::Relaxed);
                        return WalkState::Quit;
                    }
                    let Ok(e) = entry else { return WalkState::Continue };
                    let ext = e.path().extension().and_then(|x| x.to_str()).unwrap_or("").to_lowercase();
                    if !TEXT_EXT.contains(&ext.as_str()) || !e.metadata().is_ok_and(|m| m.is_file() && m.len() <= 2 << 20) {
                        return WalkState::Continue;
                    }
                    let Ok(text) = std::fs::read_to_string(e.path()) else { return WalkState::Continue };
                    // satu temuan per file supaya hasilnya tidak didominasi satu berkas
                    if let Some((i, line)) = text.lines().enumerate().find(|(_, l)| l.to_lowercase().contains(&needle)) {
                        let mut f = found.lock().unwrap();
                        if f.len() >= limit {
                            cut.store(true, Ordering::Relaxed);
                            return WalkState::Quit;
                        }
                        f.push((e.path().to_string_lossy().into_owned(), i + 1, line.trim().chars().take(100).collect::<String>()));
                    }
                    WalkState::Continue
                })
            });
        let mut out = found.into_inner().unwrap();
        out.sort();
        (out, cut.load(Ordering::Relaxed))
    })
}

// tanda minimal 4 byte supaya pemindaian isi file tidak penuh positif palsu
const MAGIC: [(&[u8], &str); 16] = [
    (b"\x89PNG\r\n\x1a\n", "PNG"), (b"\xff\xd8\xff\xe0", "JPEG"), (b"GIF89a", "GIF"), (b"PK\x03\x04", "ZIP"),
    (b"\x28\xb5\x2f\xfd", "Zstd"), (b"\x04\x22\x4d\x18", "LZ4"), (b"7z\xbc\xaf\x27\x1c", "7-Zip"), (b"Rar!\x1a\x07", "RAR"),
    (b"\x7fELF", "ELF"), (b"DDS |", "DDS"), (b"RIFF", "RIFF (WAV/AVI/WebP)"), (b"OggS", "Ogg"),
    (b"UnityFS", "Unity bundle"), (b"SQLite format 3\x00", "SQLite"), (b"%PDF-", "PDF"), (b"CRILAYLA", "CRILAYLA"),
];

/// signatures(data, limit) -> [(offset, jenis)]: format yang dikenali di awal maupun tertanam di dalam file.
#[pyfunction]
fn signatures(py: Python<'_>, data: &[u8], limit: usize) -> Vec<(usize, &'static str)> {
    py.detach(|| {
        (0..data.len())
            .filter_map(|i| MAGIC.iter().find(|(m, _)| data[i..].starts_with(m)).map(|(_, name)| (i, *name)))
            .take(limit)
            .collect()
    })
}

pub fn register(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(find_files, m)?)?;
    m.add_function(wrap_pyfunction!(dir_sizes, m)?)?;
    m.add_function(wrap_pyfunction!(grep_files, m)?)?;
    m.add_function(wrap_pyfunction!(top_processes, m)?)?;
    m.add_function(wrap_pyfunction!(signatures, m)?)
}
