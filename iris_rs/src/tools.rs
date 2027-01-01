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
    m.add_function(wrap_pyfunction!(top_processes, m)?)?;
    m.add_function(wrap_pyfunction!(signatures, m)?)
}
