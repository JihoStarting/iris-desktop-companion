# by: KangJiho
"""Tes pelurusan foto kertas (iris_docs.straighten_page, v148). Gambar sintetis: kertas putih berisi baris 'tulisan' (kotak hitam) di atas alas gelap.
Butuh OpenCV; tanpa itu seluruh tes dilewati. Jalankan: python -m unittest tests.test_iris_deskew  (dari folder proyek)"""
import io, os, random, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import iris_docs as D
from PIL import Image, ImageDraw

try:
    import numpy as np, cv2
except Exception:   # noqa: BLE001
    np = cv2 = None


def kertas(w=840, h=1188, seed=1):
    """Halaman A4 putih dengan baris 'kata' hitam; margin 80 px."""
    rnd = random.Random(seed)
    im = Image.new("RGB", (w, h), (250, 250, 247))
    dr = ImageDraw.Draw(im)
    y = 90
    while y < h - 90:
        x = 80
        while x < w - 120:
            ln = rnd.randint(30, 110)
            dr.rectangle([x, y, min(x + ln, w - 80), y + 12], fill=(20, 20, 20))
            x += ln + rnd.randint(12, 22)
        y += 30
    return im


def tempel(page, kanvas=(1400, 1700), quad=None, alas=(70, 55, 40)):
    """Tempel halaman ke alas lewat transformasi perspektif ke 'quad' (TL, TR, BR, BL) di kanvas."""
    w, h = page.size
    src = np.array([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]], dtype="float32")
    M = cv2.getPerspectiveTransform(src, np.array(quad, dtype="float32"))
    bg = np.zeros((kanvas[1], kanvas[0], 3), np.uint8); bg[:] = alas
    mask = cv2.warpPerspective(np.full((h, w), 255, np.uint8), M, kanvas)
    out = cv2.warpPerspective(np.asarray(page), M, kanvas, flags=cv2.INTER_LINEAR)
    bg[mask > 0] = out[mask > 0]
    return Image.fromarray(bg)


def kemiringan(im):
    """Kemiringan baris (derajat) lewat fungsi internal; ~0 = lurus."""
    return D._skew_angle(cv2.cvtColor(np.asarray(im.convert("RGB")), cv2.COLOR_RGB2GRAY))


def jpeg(im):
    b = io.BytesIO(); im.save(b, "JPEG", quality=92); return b.getvalue()


@unittest.skipUnless(D.CV_OK, "OpenCV belum terpasang")
class PelurusanTest(unittest.TestCase):
    def test_kertas_diputar_diluruskan(self):
        c = np.cos(np.radians(14)); s = np.sin(np.radians(14))
        ctr = np.array([700, 850]); pts = []
        for x, y in [(-420, -594), (420, -594), (420, 594), (-420, 594)]:
            pts.append([ctr[0] + x * c - y * s, ctr[1] + x * s + y * c])
        foto = tempel(kertas(), quad=pts)
        out, jenis = D.straighten_page(foto)
        self.assertEqual(jenis, "persp")
        self.assertAlmostEqual(out.width / out.height, 840 / 1188, delta=0.04)
        self.assertLess(abs(kemiringan(out)), 0.8)
        self.assertLess(abs(out.width - 840), 45); self.assertLess(abs(out.height - 1188), 60)

    def test_perspektif_foto_dari_samping(self):
        quad = [[330, 180], [1130, 130], [1230, 1480], [210, 1520]]
        out, jenis = D.straighten_page(tempel(kertas(), quad=quad))
        self.assertEqual(jenis, "persp")
        self.assertGreater(out.width / out.height, 0.55); self.assertLess(out.width / out.height, 0.85)
        self.assertLess(abs(kemiringan(out)), 1.0)

    def test_kertas_putih_di_alas_putih_pakai_canny_atau_dibiarkan(self):
        quad = [[300, 200], [1100, 180], [1130, 1480], [270, 1500]]
        out, jenis = D.straighten_page(tempel(kertas(), quad=quad, alas=(215, 215, 210)))
        self.assertIn(jenis, ("persp", "skew", ""))   # tidak boleh melempar galat; hasilnya tetap gambar utuh
        self.assertGreater(min(out.size), 300)

    def test_tanpa_tepi_hanya_miring_tulisan(self):
        c = np.asarray(kertas(1000, 1400))
        M = cv2.getRotationMatrix2D((500, 700), 5.0, 1.0)
        miring = Image.fromarray(cv2.warpAffine(c, M, (1000, 1400), borderMode=cv2.BORDER_CONSTANT, borderValue=(250, 250, 247)))
        self.assertGreater(abs(kemiringan(miring)), 3.0)
        out, jenis = D.straighten_page(miring)
        self.assertEqual(jenis, "skew")
        self.assertLess(abs(kemiringan(out)), 0.8)

    def test_halaman_sudah_lurus_dibiarkan(self):
        p = kertas(1000, 1400)
        out, jenis = D.straighten_page(p)
        self.assertEqual(jenis, ""); self.assertEqual(out.size, p.size)

    def test_kertas_terpotong_tepi_foto_tidak_diwarp(self):
        quad = [[-80, 120], [1000, 60], [1050, 1700], [-120, 1700]]   # keluar bingkai
        out, jenis = D.straighten_page(tempel(kertas(), kanvas=(1000, 1500), quad=quad))
        self.assertNotEqual(jenis, "persp")

    def test_gambar_kosong_dan_kecil_aman(self):
        for im in (Image.new("RGB", (1000, 1400), (255, 255, 255)), Image.new("RGB", (120, 90), (10, 10, 10)), Image.new("L", (800, 800), 128)):
            out, jenis = D.straighten_page(im)
            self.assertEqual(jenis, ""); self.assertEqual(out.size, im.size)

    def test_gray_L_tidak_error(self):
        out, jenis = D.straighten_page(tempel(kertas(), quad=[[330, 180], [1130, 130], [1230, 1480], [210, 1520]]).convert("L"))
        self.assertIn(jenis, ("persp", "skew", ""))

    def test_mode_scan_di_build_pdf_dan_laporan(self):
        foto = tempel(kertas(), quad=[[330, 180], [1130, 130], [1230, 1480], [210, 1520]])
        r = D.build("pdf", [("foto1.jpg", jpeg(foto)), ("lurus.jpg", jpeg(kertas(1000, 1400)))], mode="scan")
        self.assertTrue(r.data.startswith(b"%PDF")); self.assertEqual(r.pages, 2)
        self.assertEqual(r.straight.get("persp"), 1); self.assertEqual(r.straight.get("none"), 1)
        self.assertTrue(any("Pelurusan" in t for t in r.info))

    def test_straighten_false_dan_mode_asli_tidak_menyentuh(self):
        foto = jpeg(tempel(kertas(), quad=[[330, 180], [1130, 130], [1230, 1480], [210, 1520]]))
        r = D.build("pdf", [("a.jpg", foto)], mode="scan", straighten=False)
        self.assertEqual(r.straight, {}); self.assertEqual(r.info, [])
        r2 = D.build("pdf", [("a.jpg", foto)], mode="asli")
        self.assertEqual(r2.straight, {}); self.assertEqual(r2.info, [])

    def test_docx_scan_juga_lurus(self):
        foto = jpeg(tempel(kertas(), quad=[[330, 180], [1130, 130], [1230, 1480], [210, 1520]]))
        r = D.build("docx", [("a.jpg", foto)], mode="scan")
        self.assertEqual(r.straight.get("persp"), 1)


class TanpaOpenCVTest(unittest.TestCase):
    def test_tanpa_cv_scan_tetap_jalan_dan_memberi_tahu(self):
        asli = D.CV_OK
        D.CV_OK = False
        try:
            im = Image.new("RGB", (800, 600), (240, 240, 240))
            out, jenis = D.straighten_page(im)
            self.assertEqual(jenis, ""); self.assertIs(out, im)
            r = D.build("pdf", [("a.jpg", jpeg(im))], mode="scan")
            self.assertTrue(r.data.startswith(b"%PDF"))
            self.assertTrue(any("OpenCV" in t for t in r.info))
        finally:
            D.CV_OK = asli


if __name__ == "__main__":
    unittest.main()
