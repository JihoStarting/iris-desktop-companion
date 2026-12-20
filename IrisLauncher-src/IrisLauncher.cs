// by: KangJiho
// Iris Launcher - satu exe: Start / Stop / Hermes / Doctor / Update + pengaturan + tray, notifikasi, preset, penampil log.
// Skrip PowerShell (iris-start/stop/hermes/doctor) tertanam di dalam exe dan diekstrak
// ke %LOCALAPPDATA%\IrisLauncher\scripts saat dijalankan. Pengaturan: %APPDATA%\IrisLauncher\settings.ini
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO.Compression;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Iris Launcher")]
[assembly: AssemblyProduct("Iris Launcher")]
[assembly: AssemblyDescription("Peluncur IRIS desktop companion: Start, Stop, Hermes, Doctor")]
[assembly: AssemblyCompany("KangJiho")]
[assembly: AssemblyCopyright("Copyright (c) 2026 KangJiho. All rights reserved")]
// SUMBER TUNGGAL VERSI: ubah tiga baris ini saja (AppInfo.Version dibaca dari AssemblyVersion saat berjalan).
// Harus sama dengan tag rilis GitHub (mis. tag v1.4.0), kalau tidak tombol Update terus menawarkan update.
[assembly: AssemblyInformationalVersion("1.4.2")]
[assembly: AssemblyVersion("1.4.2.0")]
[assembly: AssemblyFileVersion("1.4.2.0")]

namespace IrisLauncher
{
    static class AppInfo
    {
        // Dibaca dari AssemblyVersion (Major.Minor.Build), jadi hanya ada satu tempat untuk mengubah versi.
        public static readonly string Version = ReadVersion();

        // Repo GitHub tempat rilis IrisLauncher.exe + IrisLauncher.exe.sig diunggah, format "akun/repo". Kosong = update launcher nonaktif.
        // Update launcher juga butuh $LauncherPubKeyXml di iris-update.ps1 (lihat iris-sign.ps1 -Init).
        public const string ReleaseRepo = "";

        static string ReadVersion()
        {
            try
            {
                System.Version v = Assembly.GetExecutingAssembly().GetName().Version;
                return v.Major + "." + v.Minor + "." + Math.Max(0, v.Build);
            }
            catch { return "0.0.0"; }
        }

        // Bungkus nilai dengan tanda kutip untuk baris perintah Windows. Backslash di ujung nilai (mis. "Z:\")
        // digandakan, kalau tidak backslash itu meng-escape kutip penutup dan argumen sesudahnya rusak.
        public static string Quote(string v)
        {
            if (v == null) v = "";
            v = v.Replace("\"", "");   // kutip di dalam nilai tidak boleh lolos ke baris perintah
            int n = 0;
            for (int i = v.Length - 1; i >= 0 && v[i] == '\\'; i--) n++;
            return "\"" + v + new string('\\', n) + "\"";
        }

        // Jalur penuh ke program sistem. Nama telanjang ("powershell.exe") dicari Windows di folder exe lebih dulu,
        // jadi berkas tiruan di folder yang sama (mis. Downloads) bisa ikut jalan.
        public static string Sys32(string exe)
        {
            string p = Path.Combine(Environment.SystemDirectory, exe);
            if (File.Exists(p)) return p;
            try   // proses 32-bit di Windows 64-bit: SysWOW64 tidak punya wsl.exe, pakai Sysnative
            {
                string sn = WinDir(Path.Combine("Sysnative", exe));
                if (File.Exists(sn)) return sn;
            }
            catch { }
            return exe;
        }
        public static string WinDir(string exe)
        {
            string w = Environment.GetEnvironmentVariable("WINDIR");
            if (string.IsNullOrEmpty(w)) w = @"C:\Windows";
            return Path.Combine(w, exe);
        }
        public static string PowerShellExe()
        {
            string p = Path.Combine(Path.Combine(Path.Combine(Environment.SystemDirectory, "WindowsPowerShell"), "v1.0"), "powershell.exe");
            return File.Exists(p) ? p : "powershell.exe";
        }

        [DllImport("kernel32.dll")]
        static extern bool SetProcessWorkingSetSize(IntPtr proc, IntPtr min, IntPtr max);

        // Lepas memori yang tidak terpakai ke Windows (dipanggil saat jendela diminimalkan).
        [DllImport("dwmapi.dll")]
        static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int val, int size);

        static int CRef(Color c) { return c.R | (c.G << 8) | (c.B << 16); }

        // Bar judul gelap berwarna ungu tema (Windows 11; di Windows lama diabaikan).
        public static void Chrome(IntPtr h)
        {
            try
            {
                int dark = 1; DwmSetWindowAttribute(h, 20, ref dark, 4);
                int cap = CRef(Theme.Bg); DwmSetWindowAttribute(h, 35, ref cap, 4);
                int brd = CRef(Theme.Border); DwmSetWindowAttribute(h, 34, ref brd, 4);
                int txt = CRef(Theme.Text); DwmSetWindowAttribute(h, 36, ref txt, 4);
            }
            catch { }
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
        class MEMORYSTATUSEX
        {
            public uint dwLength;
            public uint dwMemoryLoad;
            public ulong ullTotalPhys, ullAvailPhys, ullTotalPageFile, ullAvailPageFile, ullTotalVirtual, ullAvailVirtual, ullAvailExtendedVirtual;
            public MEMORYSTATUSEX() { dwLength = (uint)Marshal.SizeOf(typeof(MEMORYSTATUSEX)); }
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        static extern bool GlobalMemoryStatusEx([In, Out] MEMORYSTATUSEX lpBuffer);

        // Persen RAM sistem yang terpakai; -1 bila tidak terbaca.
        public static int RamPercent()
        {
            try
            {
                MEMORYSTATUSEX m = new MEMORYSTATUSEX();
                if (GlobalMemoryStatusEx(m)) return (int)m.dwMemoryLoad;
            }
            catch { }
            return -1;
        }

        public static void TrimMemory()
        {
            try
            {
                GC.Collect();
                GC.WaitForPendingFinalizers();
                using (Process me = Process.GetCurrentProcess())
                    SetProcessWorkingSetSize(me.Handle, (IntPtr)(-1), (IntPtr)(-1));
            }
            catch { }
        }
    }

    static class Theme
    {
        // v1.4: empat preset warna (ungu = bawaan). Dipilih lewat Alat > Tema warna; berlaku setelah launcher dibuka ulang
        // karena warna dibaca sekali saat program mulai.
        public static readonly string Name;
        public static readonly Color Bg, Panel, Text, Muted, Accent, BtnStart, BtnStop, BtnDoctor, BtnOff, Border, HeadTop, HeadBot;
        public static readonly Color Glow, Line1, Line2, Shine, LogBg, LogFg;   // kilau header, garis bawah, kilau proses, area log
        public static readonly Color Green = ColorTranslator.FromHtml("#4ADE80");
        public static readonly Color Red = ColorTranslator.FromHtml("#F87171");
        public static readonly Color Gray = ColorTranslator.FromHtml("#5B5380");
        public static readonly Color Dim = ColorTranslator.FromHtml("#7E75A8");   // teks menu nonaktif: redup tapi masih terbaca di atas Panel
        public static readonly Color Amber = ColorTranslator.FromHtml("#FBBF24");
        public static readonly Color BtnHermes = ColorTranslator.FromHtml("#8B5CF6");
        public static readonly string[] Names = new string[] { "ungu", "biru", "mawar", "hijau", "cyber" };
        public static readonly bool Cyber;            // v1.4: gaya cyberpunk (sudut terpotong, neon, scanline, huruf kapital)
        public static readonly string CyberFamily = "Consolas";

        // Nama keluarga font: cyberpunk memakai Bahnschrift (Windows 10+) bila ada, selain itu Consolas.
        public static string Fam(string normal) { return Cyber ? CyberFamily : normal; }

        // Persegi dengan sudut kiri-atas dan kanan-bawah dipotong (bentuk khas HUD cyberpunk).
        public static System.Drawing.Drawing2D.GraphicsPath Chamfer(Rectangle r, int cut)
        {
            int c = Math.Max(2, Math.Min(cut, Math.Min(r.Width, r.Height) / 3));
            System.Drawing.Drawing2D.GraphicsPath p = new System.Drawing.Drawing2D.GraphicsPath();
            p.AddPolygon(new Point[] {
                new Point(r.X + c, r.Y), new Point(r.Right, r.Y), new Point(r.Right, r.Bottom - c),
                new Point(r.Right - c, r.Bottom), new Point(r.X, r.Bottom), new Point(r.X, r.Y + c) });
            return p;
        }

        static Color H(string h) { return ColorTranslator.FromHtml(h); }

        static Theme()
        {
            string t = "ungu";
            try { t = Settings.Load().Tema; } catch { }
            if (Array.IndexOf(Names, t) < 0) t = "ungu";
            Name = t;
            Cyber = (t == "cyber");
            if (Cyber)
            {
                try { foreach (FontFamily ff in FontFamily.Families) if (ff.Name == "Bahnschrift") { CyberFamily = "Bahnschrift"; break; } }
                catch { }
            }
            switch (t)
            {
                case "cyber":
                    Bg = H("#05060D"); Panel = H("#0B1020"); Text = H("#E6FBFF"); Muted = H("#6FB3C4"); Accent = H("#00F0FF");
                    BtnStart = H("#0891A6"); BtnStop = H("#C4002D"); BtnDoctor = H("#16223F"); BtnOff = H("#0C1428"); Border = H("#0B8FA3");
                    HeadTop = H("#0A2D3D"); HeadBot = H("#05060D");
                    Glow = Color.FromArgb(0, 240, 255); Line1 = Color.FromArgb(0, 240, 255); Line2 = Color.FromArgb(255, 43, 214);
                    Shine = Color.FromArgb(252, 238, 10); LogBg = H("#03040A"); LogFg = H("#9DF6FF");
                    break;
                case "biru":
                    Bg = H("#0D1424"); Panel = H("#152038"); Text = H("#ECF3FF"); Muted = H("#9DB0D6"); Accent = H("#7CB4FF");
                    BtnStart = H("#3B7DF0"); BtnStop = H("#C4467A"); BtnDoctor = H("#243B66"); BtnOff = H("#182640"); Border = H("#27447A");
                    HeadTop = H("#1F4287"); HeadBot = H("#0E1730");
                    Glow = Color.FromArgb(90, 160, 255); Line1 = Color.FromArgb(80, 150, 246); Line2 = Color.FromArgb(112, 210, 236);
                    Shine = Color.FromArgb(170, 215, 255); LogBg = H("#090F1C"); LogFg = H("#D4E2FF");
                    break;
                case "mawar":
                    Bg = H("#1F0E1A"); Panel = H("#331529"); Text = H("#FFEEF7"); Muted = H("#CFA0BE"); Accent = H("#FF9CCB");
                    BtnStart = H("#E0488F"); BtnStop = H("#8F1D44"); BtnDoctor = H("#5E2A4B"); BtnOff = H("#3A1830"); Border = H("#6E2F58");
                    HeadTop = H("#70265A"); HeadBot = H("#2B0F22");
                    Glow = Color.FromArgb(255, 120, 190); Line1 = Color.FromArgb(236, 72, 153); Line2 = Color.FromArgb(251, 146, 60);
                    Shine = Color.FromArgb(255, 205, 170); LogBg = H("#170A13"); LogFg = H("#FFD4EA");
                    break;
                case "hijau":
                    Bg = H("#0C1A17"); Panel = H("#14302A"); Text = H("#E8FFF6"); Muted = H("#9CC9BC"); Accent = H("#6EE7B7");
                    BtnStart = H("#10A37A"); BtnStop = H("#C4467A"); BtnDoctor = H("#1F5247"); BtnOff = H("#123028"); Border = H("#1F6B5A");
                    HeadTop = H("#145C4B"); HeadBot = H("#0A1F1B");
                    Glow = Color.FromArgb(80, 230, 170); Line1 = Color.FromArgb(52, 211, 153); Line2 = Color.FromArgb(163, 230, 53);
                    Shine = Color.FromArgb(190, 255, 225); LogBg = H("#07130F"); LogFg = H("#D0F5E6");
                    break;
                default:   // ungu
                    Bg = H("#110E24"); Panel = H("#1D1838"); Text = H("#F1ECFF"); Muted = H("#A59CC9"); Accent = H("#B79CFF");
                    BtnStart = H("#7C5CF0"); BtnStop = H("#C4467A"); BtnDoctor = H("#3A2F6B"); BtnOff = H("#241E42"); Border = H("#3B2F6E");
                    HeadTop = H("#3A2670"); HeadBot = H("#171230");
                    Glow = Color.FromArgb(168, 120, 255); Line1 = Color.FromArgb(139, 92, 246); Line2 = Color.FromArgb(236, 112, 190);
                    Shine = Color.FromArgb(255, 170, 225); LogBg = H("#0C0919"); LogFg = H("#DDD4FF");
                    break;
            }
        }
    }

    // Tombol bulat dengan gradasi ungu; BackColor jadi warna dasarnya.
    class RBtn : Button
    {
        bool hover, down;
        float ht;   // v1.4: 0..1, transisi hover yang halus
        System.Windows.Forms.Timer hAnim;
        Font skin;  // v1.4: font gaya cyberpunk (dibuat sekali per ukuran)
        Font fitFont;   // v1.4.1: font yang dikecilkan otomatis bila teks tidak muat di tombol

        public RBtn()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
        }

        void Hover(bool on)
        {
            hover = on;
            if (hAnim == null)
            {
                hAnim = new System.Windows.Forms.Timer(); hAnim.Interval = 16;
                hAnim.Tick += delegate
                {
                    float target = (hover && Enabled) ? 1F : 0F;
                    ht += (target - ht) * 0.35F;
                    if (Math.Abs(target - ht) < 0.02F) { ht = target; hAnim.Stop(); }
                    Invalidate();
                };
            }
            hAnim.Start();
        }

        static Color Mix(Color a, Color b, float t)
        {
            return Color.FromArgb((int)(a.R + (b.R - a.R) * t), (int)(a.G + (b.G - a.G) * t), (int)(a.B + (b.B - a.B) * t));
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing && hAnim != null) { hAnim.Dispose(); hAnim = null; }
            if (disposing && skin != null) { skin.Dispose(); skin = null; }
            if (disposing && fitFont != null) { fitFont.Dispose(); fitFont = null; }
            base.Dispose(disposing);
        }

        // v1.4.1: kecilkan font (bukan memotong dengan "...") sampai seluruh teks muat di lebar tombol.
        Font Fit(Graphics g, Font f, string s, int avail)
        {
            if (avail < 24 || string.IsNullOrEmpty(s)) return f;
            int w = TextRenderer.MeasureText(g, s, f, new Size(100000, 1000), TextFormatFlags.NoPadding | TextFormatFlags.SingleLine).Width;
            if (w <= avail) return f;
            float ns = Math.Max(6.5F, f.Size * avail / (float)w * 0.96F);
            if (fitFont == null || Math.Abs(fitFont.Size - ns) > 0.05F || fitFont.FontFamily.Name != f.FontFamily.Name || fitFont.Style != f.Style)
            {
                if (fitFont != null) fitFont.Dispose();
                fitFont = new Font(f.FontFamily, ns, f.Style);
            }
            return fitFont;
        }

        protected override void OnMouseEnter(EventArgs e) { Hover(true); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { down = false; Hover(false); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e) { down = true; Invalidate(); base.OnMouseDown(e); }
        protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }
        protected override void OnEnabledChanged(EventArgs e) { Invalidate(); base.OnEnabledChanged(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); }
        protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }

        static GraphicsPath Round(Rectangle r, int rad)
        {
            if (Theme.Cyber) return Theme.Chamfer(r, rad + 2);
            int d = rad * 2;
            GraphicsPath p = new GraphicsPath();
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Parent != null ? Parent.BackColor : Theme.Bg);
            if (Width < 30 || Height < 24) return;
            Rectangle r = new Rectangle(2, 2, Width - 5, Height - 5);   // v1.4: sisakan 2 px untuk cahaya hover
            Color c = BackColor;
            if (!Enabled) c = Color.FromArgb((c.R + Theme.Panel.R * 2) / 3, (c.G + Theme.Panel.G * 2) / 3, (c.B + Theme.Panel.B * 2) / 3);
            float k = Enabled ? ht : 0F;
            Color top = Mix(ControlPaint.Light(c, 0.20F), ControlPaint.Light(c, 0.45F), k);
            Color bot = down ? ControlPaint.Dark(c, 0.10F) : c;
            using (GraphicsPath path = Round(r, 11))
            {
                if (k > 0.02F)
                    using (Pen glow = new Pen(Color.FromArgb((int)(90 * k), ControlPaint.Light(c, 0.7F)), 4F))
                        g.DrawPath(glow, path);
                using (LinearGradientBrush b = new LinearGradientBrush(r, top, bot, 90F))
                    g.FillPath(b, path);
                using (Pen pen = new Pen(Color.FromArgb(Enabled ? (int)((Theme.Cyber ? 110 : 60) + 110 * k) : 30, Theme.Cyber ? Theme.Accent : Color.White), 1F))
                    g.DrawPath(pen, path);
            }
            if (Focused && ShowFocusCues)
            {
                using (GraphicsPath fp = Round(new Rectangle(3, 3, Width - 7, Height - 7), 10))
                using (Pen fpen = new Pen(Color.FromArgb(220, Theme.Accent), 1.5F))
                    g.DrawPath(fpen, fp);
            }
            Rectangle tr = r; if (down) tr.Offset(0, 1);
            Font tf = Font; string tt = Text;
            if (Theme.Cyber)
            {
                if (skin == null || skin.Size != Font.Size) { if (skin != null) skin.Dispose(); skin = new Font(Theme.CyberFamily, Font.Size, FontStyle.Bold); }
                tf = skin; tt = Text.ToUpperInvariant();
            }
            tf = Fit(g, tf, tt, tr.Width - 10);
            TextRenderer.DrawText(g, tt, tf, tr, Enabled ? ForeColor : Theme.Dim,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding);
        }
    }

    enum ChipState { Off, On, Busy, Err }

    // Chip status yang bisa diklik: titik berwarna + nama layanan + keterangan kecil.
    class ServiceChip : Control
    {
        bool hover, down, pulse;
        float ht;   // v1.4: transisi hover halus
        System.Windows.Forms.Timer hAnim;
        int latency = -1;
        public int Latency
        {
            get { return latency; }
            set { if (latency != value) { latency = value; Invalidate(); } }
        }
        ChipState state = ChipState.Off;
        string caption = "Mati";
        public string Title = "";
        bool hasUpdate;
        public bool HasUpdate
        {
            get { return hasUpdate; }
            set { if (hasUpdate != value) { hasUpdate = value; Invalidate(); } }
        }
        readonly Font nameFont = new Font(Theme.Fam("Segoe UI Semibold"), 10F, Theme.Cyber ? FontStyle.Bold : FontStyle.Regular);
        readonly Font capFont = new Font(Theme.Fam("Segoe UI"), 8.5F);
        readonly System.Windows.Forms.Timer pulseTimer = new System.Windows.Forms.Timer();

        public ServiceChip()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            Cursor = Cursors.Hand;
            pulseTimer.Interval = 450;
            pulseTimer.Tick += delegate { pulse = !pulse; Invalidate(); };
        }

        public ChipState State
        {
            get { return state; }
            set
            {
                if (state == value) return;
                state = value;
                if (value == ChipState.Busy) pulseTimer.Start(); else { pulseTimer.Stop(); pulse = false; }
                Invalidate();
            }
        }

        public string Caption
        {
            get { return caption; }
            set { if (caption != value) { caption = value; Invalidate(); } }
        }

        void Hover(bool on)
        {
            hover = on;
            if (hAnim == null)
            {
                hAnim = new System.Windows.Forms.Timer(); hAnim.Interval = 16;
                hAnim.Tick += delegate
                {
                    float target = hover ? 1F : 0F;
                    ht += (target - ht) * 0.35F;
                    if (Math.Abs(target - ht) < 0.02F) { ht = target; hAnim.Stop(); }
                    Invalidate();
                };
            }
            hAnim.Start();
        }

        protected override void OnMouseEnter(EventArgs e) { Hover(true); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { down = false; Hover(false); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e) { down = true; Invalidate(); base.OnMouseDown(e); }
        protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { pulseTimer.Dispose(); if (hAnim != null) hAnim.Dispose(); nameFont.Dispose(); capFont.Dispose(); }
            base.Dispose(disposing);
        }

        static Color Mix(Color a, Color b, float t)
        {
            return Color.FromArgb((int)(a.R + (b.R - a.R) * t), (int)(a.G + (b.G - a.G) * t), (int)(a.B + (b.B - a.B) * t));
        }

        static GraphicsPath Round(Rectangle r, int rad)
        {
            if (Theme.Cyber) return Theme.Chamfer(r, rad + 2);
            int d = rad * 2;
            GraphicsPath p = new GraphicsPath();
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Parent != null ? Parent.BackColor : Theme.Bg);
            if (Width < 40 || Height < 24) return;

            Color accent = state == ChipState.On ? Theme.Green
                : state == ChipState.Busy ? Theme.Amber
                : state == ChipState.Err ? Theme.Red : Theme.Gray;

            Color fill = Mix(Theme.Panel, accent, state == ChipState.Off ? 0.0F : 0.14F);
            fill = Mix(fill, Theme.Accent, 0.14F * ht);
            if (down) fill = Mix(fill, Color.Black, 0.18F);

            Rectangle r = Theme.Cyber ? new Rectangle(2, 2, Width - 5, Height - 5) : new Rectangle(0, 0, Width - 1, Height - 1);
            using (GraphicsPath path = Round(r, 12))
            {
                // cyberpunk: cahaya neon di luar chip yang hidup
                if (Theme.Cyber && state != ChipState.Off)
                    using (Pen neon = new Pen(Color.FromArgb(state == ChipState.Busy ? (pulse ? 90 : 40) : 55, accent), 4F)) g.DrawPath(neon, path);
                using (LinearGradientBrush b = new LinearGradientBrush(r, Mix(fill, Color.White, 0.07F), fill, 90F)) g.FillPath(b, path);
                Color bc = Mix(accent, Theme.Accent, ht);
                int baseA = state == ChipState.Off ? 110 : 190;
                int alpha = (int)(baseA + (220 - baseA) * ht);
                using (Pen pen = new Pen(Color.FromArgb(alpha, bc), 1F)) g.DrawPath(pen, path);
            }
            // garis cahaya di dasar chip yang hidup / sibuk
            if (state == ChipState.On || state == ChipState.Busy)
            {
                Rectangle ul = new Rectangle(14, Height - 4, Width - 29, 2);
                using (LinearGradientBrush ub = new LinearGradientBrush(ul, Color.FromArgb(0, accent), Color.FromArgb(0, accent), 0F))
                {
                    ColorBlend ucb = new ColorBlend(3);
                    ucb.Colors = new Color[] { Color.FromArgb(0, accent), Color.FromArgb(state == ChipState.Busy ? (pulse ? 190 : 80) : 140, accent), Color.FromArgb(0, accent) };
                    ucb.Positions = new float[] { 0F, 0.5F, 1F };
                    ub.InterpolationColors = ucb;
                    g.FillRectangle(ub, ul);
                }
            }

            int cy = Height / 2;
            int dot = 12;
            Rectangle dr = new Rectangle(16, cy - dot / 2, dot, dot);
            if (state == ChipState.On || state == ChipState.Busy)
            {
                int ha = state == ChipState.Busy ? (pulse ? 90 : 30) : 55;
                Rectangle halo = Rectangle.Inflate(dr, 5, 5);
                using (SolidBrush hb = new SolidBrush(Color.FromArgb(ha, accent))) g.FillEllipse(hb, halo);
            }
            using (SolidBrush db = new SolidBrush(accent)) g.FillEllipse(db, dr);

            TextFormatFlags f = TextFormatFlags.Left | TextFormatFlags.NoPadding | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix;
            int nh = TextRenderer.MeasureText(g, Title, nameFont, new Size(1000, 100), TextFormatFlags.NoPadding).Height;
            int ch = TextRenderer.MeasureText(g, caption, capFont, new Size(1000, 100), TextFormatFlags.NoPadding).Height;
            int top = (Height - (nh + ch + 1)) / 2;
            int tx = 38;
            int tw = Math.Max(10, Width - tx - 8);
            bool bars = state == ChipState.On && latency >= 0 && Width >= 150;   // indikator sinyal hanya bila chip cukup lebar
            int ttw = bars ? tw - 20 : tw;
            TextRenderer.DrawText(g, Theme.Cyber ? Title.ToUpperInvariant() : Title, nameFont, new Rectangle(tx, top, ttw, nh), Theme.Text, f);
            Color cc = state == ChipState.Off ? Theme.Muted : accent;
            int cw = hasUpdate ? Math.Max(10, tw - 18) : tw;   // sisakan tempat untuk lencana update di kanan bawah
            TextRenderer.DrawText(g, Theme.Cyber ? caption.ToUpperInvariant() : caption, capFont, new Rectangle(tx, top + nh + 1, cw, ch), cc, f);

            if (bars)
            {
                int lv = latency < 150 ? 3 : (latency < 500 ? 2 : 1);
                Color lc = lv == 3 ? Theme.Green : (lv == 2 ? Theme.Amber : Theme.Red);
                int bx = Width - 24, by = 11;
                for (int kk = 0; kk < 3; kk++)
                {
                    int bh = 4 + kk * 3;
                    using (SolidBrush sbr = new SolidBrush(kk < lv ? lc : Color.FromArgb(70, Theme.Gray)))
                        g.FillRectangle(sbr, bx + kk * 5, by + 10 - bh, 3, bh);
                }
            }

            if (hasUpdate)
            {
                Rectangle br = new Rectangle(Width - 24, Height - 24, 15, 15);
                using (SolidBrush bb = new SolidBrush(Theme.Amber)) g.FillEllipse(bb, br);
                using (Font bf = new Font("Segoe UI", 8F, FontStyle.Bold))
                    TextRenderer.DrawText(g, "\u2191", bf, br, Theme.Bg,
                        TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
            }
        }
    }

    // Panel dengan gradasi ungu dan garis aksen tipis di bawahnya.
    // v1.4: label judul dengan efek glitch RGB singkat (hanya tema cyberpunk).
    class GlitchLabel : Label
    {
        int frames, dx;
        readonly Random rnd = new Random();
        readonly System.Windows.Forms.Timer tm = new System.Windows.Forms.Timer();

        public GlitchLabel()
        {
            if (!Theme.Cyber) return;
            tm.Interval = 90;
            tm.Tick += delegate
            {
                Form f = FindForm();
                if (f == null || !Visible || f.WindowState == FormWindowState.Minimized) return;
                if (frames > 0) { frames--; dx = rnd.Next(-4, 5); Invalidate(); }
                else if (rnd.Next(45) == 0) frames = rnd.Next(2, 5);
            };
            tm.Start();
        }

        protected override void Dispose(bool disposing) { if (disposing) tm.Dispose(); base.Dispose(disposing); }

        protected override void OnPaint(PaintEventArgs e)
        {
            if (frames <= 0) { base.OnPaint(e); return; }
            TextFormatFlags fl = TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix | TextFormatFlags.Left | TextFormatFlags.Top;
            Point o = new Point(Padding.Left, Padding.Top);
            TextRenderer.DrawText(e.Graphics, Text, Font, new Point(o.X + dx, o.Y), Theme.Line2, fl);
            TextRenderer.DrawText(e.Graphics, Text, Font, new Point(o.X - dx, o.Y), Theme.Accent, fl);
            TextRenderer.DrawText(e.Graphics, Text, Font, o, Color.White, fl);
        }
    }

    class GradPanel : Panel
    {
        bool busy;
        float sweep;                 // 0..1, posisi kilau yang bergerak di garis bawah
        public float Angle;          // sudut busur yang berputar di cincin logo
        public event EventHandler Animated;
        readonly System.Windows.Forms.Timer anim = new System.Windows.Forms.Timer();
        int skipFrame;
        Font hudFont;

        public GradPanel()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            anim.Interval = 33;
            anim.Tick += delegate
            {
                Form f = FindForm();
                if (f == null || !Visible || f.WindowState == FormWindowState.Minimized) return;   // jangan menggambar saat tersembunyi
                if (!busy)
                {
                    // cyberpunk saat diam: pita pindai tipis yang lewat pelan, setengah laju bingkai
                    if ((skipFrame++ & 1) == 0) return;
                    sweep += 0.007F; if (sweep > 1F) sweep = 0F;
                    Invalidate();
                    return;
                }
                sweep += 0.014F; if (sweep > 1F) sweep = 0F;
                Angle = (Angle + 8F) % 360F;
                Invalidate(new Rectangle(0, Height - 6, Width, 6));
                if (Theme.Cyber) Invalidate(new Rectangle(Width - 330, 4, 320, 24));   // jam HUD tetap berdetak saat sibuk
                if (Animated != null) Animated(this, EventArgs.Empty);
            };
            if (Theme.Cyber) anim.Start();
        }

        // Hiasan cyberpunk: scanline, pita pindai, siku HUD di sudut, dan penanda kuning di kanan atas.
        void PaintCyber(Graphics g)
        {
            using (Pen sp = new Pen(Color.FromArgb(34, 0, 0, 0), 1F))
                for (int y = 1; y < Height; y += 3) g.DrawLine(sp, 0, y, Width, y);
            if (!busy)
            {
                int bw = 140;
                int bx = (int)(sweep * (Width + bw)) - bw;
                Rectangle band = new Rectangle(bx, 0, bw, Height - 2);
                using (LinearGradientBrush bb = new LinearGradientBrush(band, Color.White, Color.White, 0F))
                {
                    ColorBlend bcb = new ColorBlend(3);
                    bcb.Colors = new Color[] { Color.FromArgb(0, Theme.Accent), Color.FromArgb(26, Theme.Accent), Color.FromArgb(0, Theme.Accent) };
                    bcb.Positions = new float[] { 0F, 0.5F, 1F };
                    bb.InterpolationColors = bcb;
                    g.FillRectangle(bb, band);
                }
            }
            g.SmoothingMode = SmoothingMode.None;
            using (Pen m = new Pen(Theme.Line2, 2F))
            {
                g.DrawLine(m, 6, 6, 26, 6); g.DrawLine(m, 6, 6, 6, 22);
            }
            using (Pen c = new Pen(Theme.Line1, 2F))
            {
                g.DrawLine(c, Width - 8, Height - 9, Width - 28, Height - 9); g.DrawLine(c, Width - 8, Height - 9, Width - 8, Height - 25);
            }
            using (SolidBrush y = new SolidBrush(Theme.Shine))
                g.FillRectangle(y, Width - 64, 0, 40, 3);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            // jam dan tanggal HUD di kanan atas
            if (hudFont == null) hudFont = new Font(Theme.CyberFamily, 9F);
            DateTime now = DateTime.Now;
            string hud = now.ToString("ddd dd.MM.yyyy", System.Globalization.CultureInfo.InvariantCulture).ToUpperInvariant() + "   " + now.ToString("HH:mm:ss");
            TextRenderer.DrawText(g, hud, hudFont, new Rectangle(Width - 330, 6, 308, 20), Theme.Muted,
                TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
        }

        public bool Busy
        {
            get { return busy; }
            set
            {
                if (busy == value) return;
                busy = value;
                if (busy) anim.Start();
                else
                {
                    if (!Theme.Cyber) anim.Stop();
                    sweep = 0F;
                    Invalidate();
                    if (Animated != null) Animated(this, EventArgs.Empty);
                }
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { anim.Dispose(); if (hudFont != null) hudFont.Dispose(); }
            base.Dispose(disposing);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            if (Width < 2 || Height < 2) return;
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            using (LinearGradientBrush b = new LinearGradientBrush(ClientRectangle, Theme.HeadTop, Theme.HeadBot, 20F))
                g.FillRectangle(b, ClientRectangle);
            // kilau lembut di belakang logo
            Rectangle glow = new Rectangle(-30, -40, 260, 190);
            using (GraphicsPath gp = new GraphicsPath())
            {
                gp.AddEllipse(glow);
                using (PathGradientBrush pg = new PathGradientBrush(gp))
                {
                    pg.CenterColor = Color.FromArgb(90, Theme.Glow);
                    pg.SurroundColors = new Color[] { Color.FromArgb(0, Theme.Glow) };
                    g.FillPath(pg, gp);
                }
            }
            // garis aksen bawah: ungu -> merah muda -> transparan
            Rectangle line = new Rectangle(0, Height - 2, Width, 2);
            using (LinearGradientBrush lb = new LinearGradientBrush(line, Theme.Accent, Color.FromArgb(0, Theme.Accent), 0F))
            {
                ColorBlend cb = new ColorBlend(3);
                cb.Colors = new Color[] { Color.FromArgb(200, Theme.Line1), Color.FromArgb(160, Theme.Line2), Color.FromArgb(0, Theme.Line2) };
                cb.Positions = new float[] { 0F, 0.45F, 1F };
                lb.InterpolationColors = cb;
                g.FillRectangle(lb, line);
            }
            if (Theme.Cyber) PaintCyber(g);
            // kilau yang menyapu garis bawah selama ada proses berjalan
            if (busy)
            {
                int sw = 240;
                int x = (int)(sweep * (Width + sw)) - sw;
                Rectangle seg = new Rectangle(x, Height - 3, sw, 3);
                using (LinearGradientBrush sg = new LinearGradientBrush(seg, Color.White, Color.White, 0F))
                {
                    ColorBlend scb = new ColorBlend(3);
                    scb.Colors = new Color[] { Color.FromArgb(0, Theme.Shine), Color.FromArgb(235, Theme.Shine), Color.FromArgb(0, Theme.Shine) };
                    scb.Positions = new float[] { 0F, 0.5F, 1F };
                    sg.InterpolationColors = scb;
                    g.FillRectangle(sg, seg);
                }
            }
        }
    }

    // Pil ringkasan di header: "3 dari 6 layanan hidup" dengan titik warna.
    class SummaryPill : Control
    {
        int on, total = 6;
        readonly Font f = new Font(Theme.Fam("Segoe UI Semibold"), 9.5F, Theme.Cyber ? FontStyle.Bold : FontStyle.Regular);

        public SummaryPill()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.SupportsTransparentBackColor, true);
            BackColor = Color.Transparent;
        }

        public void SetCount(int n, int t) { if (on != n || total != t) { on = n; total = t; Invalidate(); } }

        protected override void Dispose(bool disposing) { if (disposing) f.Dispose(); base.Dispose(disposing); }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            Color c = on == 0 ? Theme.Gray : (on >= total ? Theme.Green : Theme.Amber);
            Rectangle r = new Rectangle(0, 0, Width - 1, Height - 1);
            int d = r.Height;
            using (GraphicsPath p = Theme.Cyber ? Theme.Chamfer(r, 9) : new GraphicsPath())
            {
                if (!Theme.Cyber)
                {
                    p.AddArc(r.X, r.Y, d, d, 90, 180);
                    p.AddArc(r.Right - d, r.Y, d, d, 270, 180);
                    p.CloseFigure();
                }
                using (SolidBrush b = new SolidBrush(Color.FromArgb(70, 12, 8, 30))) g.FillPath(b, p);
                using (Pen pen = new Pen(Color.FromArgb(150, c), 1F)) g.DrawPath(pen, p);
            }
            Rectangle dot = new Rectangle(14, Height / 2 - 5, 10, 10);
            using (SolidBrush hb = new SolidBrush(Color.FromArgb(60, c))) g.FillEllipse(hb, Rectangle.Inflate(dot, 4, 4));
            using (SolidBrush db = new SolidBrush(c)) g.FillEllipse(db, dot);
            string txt = on == 0 ? "Semua mati" : (on >= total ? "Semua hidup" : on + " dari " + total + " hidup");
            if (Theme.Cyber) txt = txt.ToUpperInvariant();
            TextRenderer.DrawText(g, txt, f, new Rectangle(32, 0, Width - 36, Height), Theme.Text,
                TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
        }
    }

    enum StatusKind { Idle, Busy, Ok, Warn }

    // Status di kiri bawah: kosong saat diam, titik berdenyut saat bekerja, titik hijau/kuning setelah selesai.
    class StatusText : Control
    {
        StatusKind kind = StatusKind.Idle;
        string text = "";
        bool pulse;
        readonly Font f = new Font("Segoe UI", 9.5F);
        readonly System.Windows.Forms.Timer t = new System.Windows.Forms.Timer();

        public StatusText()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            t.Interval = 450;
            t.Tick += delegate { pulse = !pulse; Invalidate(); };
        }

        public void Set(StatusKind k, string s)
        {
            kind = k; text = s ?? "";
            if (k == StatusKind.Busy) t.Start(); else { t.Stop(); pulse = false; }
            Invalidate();
        }

        protected override void Dispose(bool disposing) { if (disposing) { t.Dispose(); f.Dispose(); } base.Dispose(disposing); }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Parent != null ? Parent.BackColor : Theme.Bg);
            if (kind == StatusKind.Idle || text.Length == 0) return;
            Color c = kind == StatusKind.Ok ? Theme.Green : Theme.Amber;
            Rectangle dot = new Rectangle(2, Height / 2 - 4, 8, 8);
            int ha = kind == StatusKind.Busy ? (pulse ? 110 : 30) : 50;
            using (SolidBrush hb = new SolidBrush(Color.FromArgb(ha, c))) g.FillEllipse(hb, Rectangle.Inflate(dot, 4, 4));
            using (SolidBrush db = new SolidBrush(c)) g.FillEllipse(db, dot);
            TextRenderer.DrawText(g, text, f, new Rectangle(20, 0, Width - 20, Height), Theme.Muted,
                TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding | TextFormatFlags.EndEllipsis);
        }
    }

    static class Res
    {
        public static Stream Open(string name)
        {
            return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        }

        public static Image Logo()
        {
            using (Stream s = Open("logo.png")) { return Image.FromStream(s); }
        }

        public static Icon AppIcon()
        {
            using (Stream s = Open("iris.ico")) { return new Icon(s); }
        }

        public static string HistoryFile()
        {
            return Path.Combine(Path.GetDirectoryName(ScriptDir()), "update-history.log");
        }

        public static string ScriptDir()
        {
            string b = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrEmpty(b)) b = Path.GetTempPath();
            return Path.Combine(Path.Combine(b, "IrisLauncher"), "scripts");
        }

        // Skrip yang ditanam di exe. HARUS sama dengan daftar /resource di build.bat.
        // iris-backup.ps1 opsional: bila tidak ikut tertanam, hanya fitur Cadangan yang tidak tersedia; Start, Stop, Doctor, dan Update tetap jalan.
        // Skrip wajib yang tidak tertanam melempar galat yang jelas (bukan NullReferenceException dari Stream null).
        static readonly string[] ScriptNames = new string[] { "iris-start.ps1", "iris-stop.ps1", "iris-hermes.ps1", "iris-doctor.ps1", "iris-service.ps1", "iris-update.ps1", "iris-backup.ps1" };
        static readonly string[] OptionalScripts = new string[] { "iris-backup.ps1" };
        static readonly List<string> missingScripts = new List<string>();

        public static string[] MissingScripts() { lock (missingScripts) { return missingScripts.ToArray(); } }
        public static bool IsMissing(string name) { lock (missingScripts) { return missingScripts.Contains(name); } }

        // true = lewati skrip ini (opsional dan memang tidak tertanam). Skrip wajib yang tidak tertanam: galat yang jelas.
        static bool SkipIfAbsent(string n, Stream s)
        {
            if (s != null) return false;
            if (Array.IndexOf(OptionalScripts, n) < 0)
                throw new InvalidOperationException("Skrip wajib " + n + " tidak tertanam di exe ini. Bangun ulang exe dengan build.bat (semua berkas .ps1 harus ada di folder yang sama).");
            lock (missingScripts) { if (!missingScripts.Contains(n)) missingScripts.Add(n); }
            return true;
        }

        // Dipanggil sebelum setiap eksekusi skrip: bila isi berkas di disk beda dengan resource exe
        // (diubah program lain / rusak), tulis ulang. Skrip dijalankan dengan -ExecutionPolicy Bypass.
        public static void EnsureScripts()
        {
            string dir = ScriptDir();
            Directory.CreateDirectory(dir);
            foreach (string n in ScriptNames)
            {
                byte[] want;
                using (Stream s = Open(n))
                {
                    if (SkipIfAbsent(n, s)) continue;
                    using (MemoryStream ms = new MemoryStream())
                    {
                        byte[] buf = new byte[8192]; int r;
                        while ((r = s.Read(buf, 0, buf.Length)) > 0) ms.Write(buf, 0, r);
                        want = ms.ToArray();
                    }
                }
                string path = Path.Combine(dir, n);
                bool same = false;
                try
                {
                    if (File.Exists(path))
                    {
                        byte[] have = File.ReadAllBytes(path);
                        if (have.Length == want.Length)
                        {
                            using (System.Security.Cryptography.SHA256 sha = System.Security.Cryptography.SHA256.Create())
                                same = Convert.ToBase64String(sha.ComputeHash(have)) == Convert.ToBase64String(sha.ComputeHash(want));
                        }
                    }
                }
                catch { same = false; }
                if (!same) File.WriteAllBytes(path, want);
            }
        }

        // Menulis ulang skrip dari resource setiap kali launcher dibuka (selalu sama dengan versi exe).
        public static void ExtractScripts()
        {
            string dir = ScriptDir();
            Directory.CreateDirectory(dir);
            foreach (string n in ScriptNames)
            {
                using (Stream s = Open(n))
                {
                    if (SkipIfAbsent(n, s)) continue;
                    using (FileStream f = new FileStream(Path.Combine(dir, n), FileMode.Create, FileAccess.Write))
                    {
                        byte[] buf = new byte[8192];
                        int r;
                        while ((r = s.Read(buf, 0, buf.Length)) > 0) f.Write(buf, 0, r);
                    }
                }
            }
        }
    }

    class Settings
    {
        public string Proyek = "";
        public bool ProyekDariFolderExe = false;   // true: Proyek BELUM dikonfirmasi pengguna, diambil dari folder exe (lihat Load dan MainForm)
        public string Distro = "Ubuntu";
        public int TungguDetik = 90;
        public bool Penjaga = true;
        public bool Overlay = true;
        public bool StopSemua = true;
        public bool KonfirmasiStop = true;
        public bool AutoStart = false;
        public bool TutupMatikan = true;   // menutup launcher ikut mematikan semua layanan Iris
        public bool CekUpdate = true;      // cek update komponen di latar belakang saat launcher dibuka
        public bool VoiceGpu = true;       // VOICEVOX Windows (vv-engine): true = GPU (DirectML), false = CPU
        public bool MinimalKeTray = true;        // v1.1: minimalkan = sembunyi ke ikon tray
        public bool TutupKeTray = false;         // v1.1: tombol X hanya menyembunyikan ke tray
        public bool MulaiDenganWindows = false;  // v1.1: launcher dibuka saat Windows menyala (--tray)
        public bool Notifikasi = true;           // v1.1: balon notifikasi saat layanan berhenti sendiri
        public bool AutoPulih = false;           // v1.1: nyalakan ulang layanan yang berhenti sendiri (maks 1x / 10 menit)
        public bool RotasiLog = true;            // v1.1: rapikan log > 5 MB, hapus arsip > 14 hari
        public bool Hotkey = false;              // v1.1: Ctrl+Alt+I menampilkan / menyembunyikan launcher
        public bool HematRam = false;            // tawarkan mematikan Hermes saat RAM sistem lama di atas batas
        public bool AutoCadangan = true;         // v121: buat cadangan otomatis kalau yang terakhir lebih dari 7 hari (simpan 5)
        public bool Kompak = false;              // v1.4: mode ringkas (log disembunyikan)
        public bool DiAtas = false;              // v1.4: jendela selalu di atas
        public string Tema = "ungu";             // v1.4: preset warna (ungu / biru / mawar / hijau)
        public int WinX = int.MinValue, WinY = int.MinValue;   // v1.4: posisi jendela terakhir (MinValue = belum ada)

        public static string FilePath()
        {
            string b = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
            if (string.IsNullOrEmpty(b)) b = Path.GetTempPath();
            return Path.Combine(Path.Combine(b, "IrisLauncher"), "settings.ini");
        }

        public static bool IsProject(string dir)
        {
            return !string.IsNullOrEmpty(dir) && Directory.Exists(dir) && (File.Exists(Path.Combine(Path.Combine(dir, "backend"), "server.py")) || File.Exists(Path.Combine(dir, "server.py")));
        }

        static bool B(string v, bool d)
        {
            if (v == null) return d;
            v = v.Trim().ToLowerInvariant();
            if (v == "1" || v == "true" || v == "ya") return true;
            if (v == "0" || v == "false" || v == "tidak") return false;
            return d;
        }

        public static Settings Load()
        {
            Settings s = new Settings();
            try
            {
                string p = FilePath();
                if (File.Exists(p))
                {
                    foreach (string line in File.ReadAllLines(p, Encoding.UTF8))
                    {
                        int i = line.IndexOf('=');
                        if (i <= 0) continue;
                        string k = line.Substring(0, i).Trim().ToLowerInvariant();
                        string v = line.Substring(i + 1).Trim();
                        switch (k)
                        {
                            case "proyek": s.Proyek = v; break;
                            case "distro": if (v.Length > 0) s.Distro = v; break;
                            case "tunggudetik": { int n; if (int.TryParse(v, out n) && n >= 10 && n <= 900) s.TungguDetik = n; break; }
                            case "penjaga": s.Penjaga = B(v, s.Penjaga); break;
                            case "overlay": s.Overlay = B(v, s.Overlay); break;
                            case "stopsemua": s.StopSemua = B(v, s.StopSemua); break;
                            case "konfirmasistop": s.KonfirmasiStop = B(v, s.KonfirmasiStop); break;
                            case "autostart": s.AutoStart = B(v, s.AutoStart); break;
                            case "tutupmatikan": s.TutupMatikan = B(v, s.TutupMatikan); break;
                            case "vvgpu": s.VoiceGpu = B(v, s.VoiceGpu); break;
                            case "cekupdate": s.CekUpdate = B(v, s.CekUpdate); break;
                            case "hematram": s.HematRam = B(v, s.HematRam); break;
                            case "minimalketray": s.MinimalKeTray = B(v, s.MinimalKeTray); break;
                            case "tutupketray": s.TutupKeTray = B(v, s.TutupKeTray); break;
                            case "mulaidenganwindows": s.MulaiDenganWindows = B(v, s.MulaiDenganWindows); break;
                            case "notifikasi": s.Notifikasi = B(v, s.Notifikasi); break;
                            case "autopulih": s.AutoPulih = B(v, s.AutoPulih); break;
                            case "rotasilog": s.RotasiLog = B(v, s.RotasiLog); break;
                            case "hotkey": s.Hotkey = B(v, s.Hotkey); break;
                            case "autocadangan": s.AutoCadangan = B(v, s.AutoCadangan); break;
                            case "kompak": s.Kompak = B(v, s.Kompak); break;
                            case "diatas": s.DiAtas = B(v, s.DiAtas); break;
                            case "tema": { string tv = v.ToLowerInvariant(); if (Array.IndexOf(Theme.Names, tv) >= 0) s.Tema = tv; break; }
                            case "winx": { int n; if (int.TryParse(v, out n)) s.WinX = n; break; }
                            case "winy": { int n; if (int.TryParse(v, out n)) s.WinY = n; break; }
                        }
                    }
                }
            }
            catch { }

            // Berkas settings.ini bisa diedit tangan; nilainya masuk ke baris perintah PowerShell, jadi periksa lagi di sini.
            if (!System.Text.RegularExpressions.Regex.IsMatch(s.Distro, @"^[A-Za-z0-9._-]+$")) s.Distro = "Ubuntu";
            foreach (char ch in s.Proyek) { if (ch == '"' || ch < ' ') { s.Proyek = ""; break; } }

            if (!IsProject(s.Proyek))
            {
                string exeDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\', '/');
                // Jangan langsung dipercaya: folder exe bisa saja hasil unduhan/ekstrak yang tidak dikenal. MainForm meminta konfirmasi dulu.
                if (IsProject(exeDir)) { s.Proyek = exeDir; s.ProyekDariFolderExe = true; }
            }
            return s;
        }

        public void Save()
        {
            string p = FilePath();
            Directory.CreateDirectory(Path.GetDirectoryName(p));
            List<string> l = new List<string>();
            l.Add("proyek=" + Proyek);
            l.Add("distro=" + Distro);
            l.Add("tunggudetik=" + TungguDetik);
            l.Add("penjaga=" + (Penjaga ? "1" : "0"));
            l.Add("overlay=" + (Overlay ? "1" : "0"));
            l.Add("stopsemua=" + (StopSemua ? "1" : "0"));
            l.Add("konfirmasistop=" + (KonfirmasiStop ? "1" : "0"));
            l.Add("autostart=" + (AutoStart ? "1" : "0"));
            l.Add("tutupmatikan=" + (TutupMatikan ? "1" : "0"));
            l.Add("vvgpu=" + (VoiceGpu ? "1" : "0"));
            l.Add("cekupdate=" + (CekUpdate ? "1" : "0"));
                l.Add("hematram=" + (HematRam ? "1" : "0"));
            l.Add("minimalketray=" + (MinimalKeTray ? "1" : "0"));
            l.Add("tutupketray=" + (TutupKeTray ? "1" : "0"));
            l.Add("mulaidenganwindows=" + (MulaiDenganWindows ? "1" : "0"));
            l.Add("notifikasi=" + (Notifikasi ? "1" : "0"));
            l.Add("autopulih=" + (AutoPulih ? "1" : "0"));
            l.Add("rotasilog=" + (RotasiLog ? "1" : "0"));
            l.Add("hotkey=" + (Hotkey ? "1" : "0"));
            l.Add("autocadangan=" + (AutoCadangan ? "1" : "0"));
            l.Add("kompak=" + (Kompak ? "1" : "0"));
            l.Add("diatas=" + (DiAtas ? "1" : "0"));
            l.Add("tema=" + Tema);
            if (WinX != int.MinValue && WinY != int.MinValue) { l.Add("winx=" + WinX); l.Add("winy=" + WinY); }
            File.WriteAllLines(p, l.ToArray(), Encoding.UTF8);
        }

        // Argumen iris-stop.ps1 (sama dengan tombol Stop): StopSemua=false -> hanya overlay + server.py
        public string StopArgs()
        {
            string a = "-Proyek " + AppInfo.Quote(Proyek) + " -Distro " + AppInfo.Quote(Distro);
            if (!StopSemua) a += " -TanpaWSL";
            return a;
        }

        public Settings Clone() { return (Settings)MemberwiseClone(); }
    }

    class SettingsForm : Form
    {
        public Settings Result;

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            AppInfo.Chrome(Handle);
        }
        TextBox tbProyek, tbDistro;
        NumericUpDown nudTunggu;
        CheckBox cbPenjaga, cbOverlay, cbKonfirm, cbAuto, cbTutup;
        CheckBox cbTray, cbXTray, cbWin, cbNotif, cbPulih, cbRotasi, cbHotkey, cbCekUpd, cbHemat;
        RadioButton rbSemua, rbSebagian, rbGpu, rbCpu;
        Label lblCek;
        Panel body;   // v1.4.1: isi yang bisa digulir; tombol Simpan/Batal di panel bawah yang tetap terlihat

        public SettingsForm(Settings s)
        {
            Text = "Pengaturan Iris Launcher";
            AutoScaleMode = AutoScaleMode.Dpi;
            AutoScaleDimensions = new SizeF(96F, 96F);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false; MinimizeBox = false;
            StartPosition = FormStartPosition.CenterParent;
            ClientSize = new Size(640, 632);
            BackColor = Theme.Bg; ForeColor = Theme.Text;
            Font = new Font("Segoe UI", 9.5F);
            try { Icon = Res.AppIcon(); } catch { }

            body = new Panel(); body.Dock = DockStyle.Fill; body.AutoScroll = true; body.BackColor = Theme.Bg;
            Panel foot = new Panel(); foot.Dock = DockStyle.Bottom; foot.Height = 56; foot.BackColor = Theme.Bg;
            Controls.Add(body); Controls.Add(foot);

            int y = 16;
            body.Controls.Add(L("Folder proyek Iris (berisi server.py)", 20, y)); y += 24;
            tbProyek = T(s.Proyek, 20, y, 460); tbProyek.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            tbProyek.TextChanged += delegate { Cek(); };
            Button bp = new RBtn(); bp.Text = "Pilih..."; bp.SetBounds(490, y - 1, 110, 28); bp.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            Flat(bp, Theme.BtnDoctor); bp.Click += Pilih;
            body.Controls.Add(tbProyek); body.Controls.Add(bp); y += 34;
            lblCek = L("", 20, y); lblCek.AutoSize = false; lblCek.Size = new Size(580, 20); body.Controls.Add(lblCek); y += 34;

            body.Controls.Add(L("Nama distro WSL", 20, y));
            tbDistro = T(s.Distro, 300, y - 3, 300); body.Controls.Add(tbDistro); y += 36;

            body.Controls.Add(L("Batas tunggu layanan (detik)", 20, y));
            nudTunggu = new NumericUpDown(); nudTunggu.Minimum = 10; nudTunggu.Maximum = 900;
            nudTunggu.Value = Math.Max(10, Math.Min(900, s.TungguDetik));
            nudTunggu.SetBounds(300, y - 3, 100, 28);
            nudTunggu.BackColor = Theme.Panel; nudTunggu.ForeColor = Theme.Text;
            body.Controls.Add(nudTunggu); y += 40;

            cbPenjaga = C("Buka sesi penjaga WSL saat Start (supaya WSL tidak mati sendiri)", s.Penjaga, 20, y); y += 28;
            cbOverlay = C("Jalankan overlay Iris saat Start", s.Overlay, 20, y); y += 36;

            GroupBox g = new GroupBox(); g.Text = "Tombol Stop"; g.ForeColor = Theme.Muted;
            g.SetBounds(20, y, 580, 84);
            rbSemua = new RadioButton(); rbSemua.Text = "Matikan semuanya, termasuk WSL (RAM lepas)";
            rbSemua.SetBounds(14, 24, 548, 24); rbSemua.ForeColor = Theme.Text; rbSemua.Checked = s.StopSemua;
            rbSebagian = new RadioButton(); rbSebagian.Text = "Hanya overlay dan server.py (WSL dan Hermes tetap hidup)";
            rbSebagian.SetBounds(14, 50, 548, 24); rbSebagian.ForeColor = Theme.Text; rbSebagian.Checked = !s.StopSemua;
            g.Controls.Add(rbSemua); g.Controls.Add(rbSebagian); body.Controls.Add(g); y += 98;

            GroupBox gv = new GroupBox(); gv.Text = "Mesin suara VOICEVOX (berlaku saat VOICEVOX dinyalakan berikutnya)"; gv.ForeColor = Theme.Muted;
            gv.SetBounds(20, y, 580, 84);
            rbGpu = new RadioButton(); rbGpu.Text = "GPU (DirectML), lebih cepat; otomatis ke CPU bila GPU gagal";
            rbGpu.SetBounds(14, 24, 548, 24); rbGpu.ForeColor = Theme.Text; rbGpu.Checked = s.VoiceGpu;
            rbCpu = new RadioButton(); rbCpu.Text = "CPU saja, lebih hemat daya (tanpa --use_gpu)";
            rbCpu.SetBounds(14, 50, 548, 24); rbCpu.ForeColor = Theme.Text; rbCpu.Checked = !s.VoiceGpu;
            gv.Controls.Add(rbGpu); gv.Controls.Add(rbCpu); body.Controls.Add(gv); y += 98;

            cbKonfirm = C("Tanya konfirmasi sebelum mematikan (Stop dan Hermes)", s.KonfirmasiStop, 20, y); y += 28;
            cbAuto = C("Jalankan Start otomatis saat launcher dibuka", s.AutoStart, 20, y); y += 28;
            cbTutup = C("Saat launcher ditutup, matikan juga semua layanan Iris (sesuai pilihan Stop)", s.TutupMatikan, 20, y); y += 36;

            Label hdr = L("Tray, notifikasi, dan otomatisasi", 20, y); hdr.ForeColor = Theme.Muted; body.Controls.Add(hdr); y += 26;
            cbTray = C("Minimalkan ke tray (ikon dekat jam), bukan ke taskbar", s.MinimalKeTray, 20, y); y += 28;
            cbXTray = C("Tombol X hanya menyembunyikan ke tray (layanan tidak dimatikan)", s.TutupKeTray, 20, y); y += 28;
            cbWin = C("Buka launcher saat Windows menyala (langsung ke tray)", s.MulaiDenganWindows, 20, y); y += 28;
            cbNotif = C("Notifikasi saat layanan berhenti sendiri", s.Notifikasi, 20, y); y += 28;
            cbPulih = C("Nyalakan ulang otomatis layanan yang berhenti (maks 1x / 10 menit)", s.AutoPulih, 20, y); y += 28;
            cbRotasi = C("Rapikan log besar (> 5 MB) dan hapus arsip log > 14 hari", s.RotasiLog, 20, y); y += 28;
            cbHotkey = C("Pintasan global Ctrl+Alt+I: tampilkan / sembunyikan launcher", s.Hotkey, 20, y); y += 28;
            cbCekUpd = C("Cek update komponen otomatis saat launcher dibuka (butuh internet)", s.CekUpdate, 20, y); y += 28;
            cbHemat = C("Tawarkan mematikan Hermes bila RAM sistem 90% atau lebih selama 3 menit", s.HematRam, 20, y); y += 32;

            Button ok = new RBtn(); ok.Text = "Simpan"; ok.SetBounds(640 - 20 - 100 - 10 - 110, 11, 110, 34); ok.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            Flat(ok, Theme.BtnStart); ok.Click += Simpan;
            Button cancel = new RBtn(); cancel.Text = "Batal"; cancel.SetBounds(640 - 20 - 100, 11, 100, 34); cancel.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            Flat(cancel, Theme.BtnDoctor); cancel.DialogResult = DialogResult.Cancel;
            foot.Controls.Add(ok); foot.Controls.Add(cancel);
            AcceptButton = ok; CancelButton = cancel;
            Cek();

            // Isi lebih panjang dari layar kecil: bagian atas bisa digulir, tombol di bawah selalu terlihat.
            int contentH = y + 12 + foot.Height;
            float sc = 1F;
            try { using (Graphics gr = CreateGraphics()) sc = gr.DpiX / 96F; } catch { }
            if (sc < 1F) sc = 1F;
            int maxH = (int)(Screen.PrimaryScreen.WorkingArea.Height / sc) - 100;   // tinggi layar dalam satuan 96 dpi
            body.AutoScrollMinSize = new Size(0, y + 12);
            ClientSize = new Size(640, Math.Min(contentH, Math.Max(420, maxH)));
        }

        // Pengaman terakhir: jangan pernah lebih tinggi dari area kerja layar (mis. layar kecil atau skala DPI besar).
        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            Rectangle wa = Screen.FromControl(this).WorkingArea;
            if (Height > wa.Height - 16) Height = wa.Height - 16;
            int top = wa.Top + Math.Max(0, (wa.Height - Height) / 2);
            int left = Math.Max(wa.Left, Math.Min(Left, wa.Right - Width));
            Location = new Point(left, top);
        }

        Label L(string t, int x, int y)
        {
            Label l = new Label(); l.Text = t; l.AutoSize = true; l.Location = new Point(x, y);
            l.ForeColor = Theme.Text; return l;
        }

        TextBox T(string t, int x, int y, int w)
        {
            TextBox b = new TextBox(); b.Text = t; b.SetBounds(x, y, w, 26);
            b.BackColor = Theme.Panel; b.ForeColor = Theme.Text; b.BorderStyle = BorderStyle.FixedSingle;
            return b;
        }

        CheckBox C(string t, bool v, int x, int y)
        {
            CheckBox c = new CheckBox(); c.Text = t; c.Checked = v; c.AutoSize = true;
            c.Location = new Point(x, y); c.ForeColor = Theme.Text; body.Controls.Add(c); return c;
        }

        static void Flat(Button b, Color c)
        {
            b.FlatStyle = FlatStyle.Flat; b.FlatAppearance.BorderSize = 0;
            b.BackColor = c; b.ForeColor = Color.White; b.Cursor = Cursors.Hand;
        }

        void Cek()
        {
            string d = tbProyek.Text.Trim();
            if (d.Length == 0) { lblCek.Text = "Belum diisi."; lblCek.ForeColor = Theme.Red; }
            else if (Settings.IsProject(d)) { lblCek.Text = "OK: server.py ditemukan di folder ini."; lblCek.ForeColor = Theme.Green; }
            else { lblCek.Text = "server.py tidak ditemukan di folder ini."; lblCek.ForeColor = Theme.Red; }
        }

        void Pilih(object sender, EventArgs e)
        {
            using (FolderBrowserDialog f = new FolderBrowserDialog())
            {
                f.Description = "Pilih folder proyek Iris (yang berisi server.py)";
                if (Directory.Exists(tbProyek.Text)) f.SelectedPath = tbProyek.Text;
                if (f.ShowDialog(this) == DialogResult.OK) tbProyek.Text = f.SelectedPath;
            }
        }

        void Simpan(object sender, EventArgs e)
        {
            string proyek = tbProyek.Text.Trim();
            if (proyek.Length > 3) proyek = proyek.TrimEnd('\\', '/');
            string distro = tbDistro.Text.Trim();
            if (proyek.Contains("\"")) { MessageBox.Show(this, "Folder proyek tidak boleh berisi tanda kutip.", "Pengaturan"); return; }
            if (!Regex.IsMatch(distro, @"^[A-Za-z0-9._-]+$")) { MessageBox.Show(this, "Nama distro hanya boleh huruf, angka, titik, minus, dan garis bawah (contoh: Ubuntu).", "Pengaturan"); return; }
            if (!Settings.IsProject(proyek))
            {
                DialogResult r = MessageBox.Show(this, "server.py tidak ditemukan di folder itu. Tetap simpan?", "Pengaturan", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                if (r != DialogResult.Yes) return;
            }
            Settings s = new Settings();
            s.Proyek = proyek; s.Distro = distro; s.TungguDetik = (int)nudTunggu.Value;
            s.Penjaga = cbPenjaga.Checked; s.Overlay = cbOverlay.Checked;
            s.StopSemua = rbSemua.Checked; s.KonfirmasiStop = cbKonfirm.Checked; s.AutoStart = cbAuto.Checked; s.TutupMatikan = cbTutup.Checked;
            s.VoiceGpu = rbGpu.Checked;
            s.MinimalKeTray = cbTray.Checked; s.TutupKeTray = cbXTray.Checked; s.MulaiDenganWindows = cbWin.Checked;
            s.Notifikasi = cbNotif.Checked; s.AutoPulih = cbPulih.Checked; s.RotasiLog = cbRotasi.Checked; s.Hotkey = cbHotkey.Checked; s.CekUpdate = cbCekUpd.Checked; s.HematRam = cbHemat.Checked;
            Result = s;
            DialogResult = DialogResult.OK;
            Close();
        }
    }

    // ---------------------------------------------------------------- v1.1: jalankan bersama Windows
    static class Startup
    {
        const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        const string ValName = "IrisLauncher";

        // Menulis / menghapus entri HKCU\...\Run (tanpa hak admin). Peluncur dibuka dengan --tray (langsung ke tray).
        public static void Set(bool on)
        {
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RunKey, true))
                {
                    if (k == null) return;
                    if (on) k.SetValue(ValName, "\"" + Application.ExecutablePath + "\" --tray");
                    else if (k.GetValue(ValName) != null) k.DeleteValue(ValName, false);
                }
            }
            catch { }
        }
    }

    // ---------------------------------------------------------------- v1.1: menu gelap (tray, Alat, Preset)
    class DarkColors : ProfessionalColorTable
    {
        public override Color ToolStripDropDownBackground { get { return Theme.Panel; } }
        public override Color ImageMarginGradientBegin { get { return Theme.Panel; } }
        public override Color ImageMarginGradientMiddle { get { return Theme.Panel; } }
        public override Color ImageMarginGradientEnd { get { return Theme.Panel; } }
        public override Color MenuBorder { get { return Theme.Border; } }
        public override Color MenuItemBorder { get { return Theme.Accent; } }
        public override Color MenuItemSelected { get { return Theme.BtnDoctor; } }
        public override Color MenuItemSelectedGradientBegin { get { return Theme.BtnDoctor; } }
        public override Color MenuItemSelectedGradientEnd { get { return Theme.BtnDoctor; } }
        public override Color MenuItemPressedGradientBegin { get { return Theme.BtnDoctor; } }
        public override Color MenuItemPressedGradientMiddle { get { return Theme.BtnDoctor; } }
        public override Color MenuItemPressedGradientEnd { get { return Theme.BtnDoctor; } }
        public override Color SeparatorDark { get { return Theme.Border; } }
        public override Color SeparatorLight { get { return Theme.Border; } }
    }

    // Item menu nonaktif tidak digambar sebagai terpilih: ToolStripProfessionalRenderer menggambar kotak aksen
    // di sekeliling item abu-abu saat kursor di atasnya, sehingga tampak seperti bisa diklik. Teksnya diredupkan.
    class DarkRenderer : ToolStripProfessionalRenderer
    {
        public DarkRenderer() : base(new DarkColors()) { }

        protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e)
        {
            if (e.Item != null && !e.Item.Enabled) return;
            base.OnRenderMenuItemBackground(e);
        }

        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
        {
            if (e.Item != null && !e.Item.Enabled) e.TextColor = Theme.Dim;
            base.OnRenderItemText(e);
        }
    }

    // ---------------------------------------------------------------- v1.1: ikon tray berwarna sesuai status
    static class TrayIcons
    {
        static readonly Dictionary<int, Icon> cache = new Dictionary<int, Icon>();

        // 0 = abu-abu (semua mati), 1 = kuning (sebagian hidup), 2 = hijau (semua hidup)
        public static Icon Get(int level)
        {
            Icon ic;
            if (cache.TryGetValue(level, out ic)) return ic;
            ic = null;
            try
            {
                Color dot = level == 2 ? Theme.Green : (level == 1 ? Theme.Amber : Theme.Gray);
                using (Icon src = Res.AppIcon())
                using (Icon big = new Icon(src, new Size(32, 32)))
                using (Bitmap bmp = new Bitmap(32, 32))
                using (Graphics g = Graphics.FromImage(bmp))
                {
                    g.SmoothingMode = SmoothingMode.AntiAlias;
                    g.DrawIcon(big, new Rectangle(0, 0, 32, 32));
                    Rectangle r = new Rectangle(17, 17, 14, 14);
                    using (Brush b = new SolidBrush(dot)) g.FillEllipse(b, r);
                    using (Pen p = new Pen(Theme.Bg, 2F)) g.DrawEllipse(p, r);
                    // Handle sengaja tidak dibebaskan: hanya 3 ikon, dipakai selama proses hidup.
                    ic = Icon.FromHandle(bmp.GetHicon());
                }
            }
            catch { ic = null; }
            if (ic == null) { try { ic = Res.AppIcon(); } catch { } }
            cache[level] = ic;
            return ic;
        }
    }

    // ---------------------------------------------------------------- v1.1: penampil log layanan
    class LogForm : Form
    {
        readonly string dir;
        ComboBox cb;
        RichTextBox rt;
        CheckBox cbLive;
        System.Windows.Forms.Timer tm;
        string lastText = null;

        static readonly string[] Names = new string[] {
            "iris-start.log", "iris-server.out.log", "iris-server.err.log",
            "iris-voicevox.out.log", "iris-voicevox.err.log",
            "iris-overlay.out.log", "iris-overlay.err.log",
            // log proses sebelumnya (dipindah oleh skrip Start sebelum proses baru menimpanya); berguna setelah crash
            "iris-server.err.log.old", "iris-server.out.log.old",
            "iris-voicevox.err.log.old", "iris-voicevox.out.log.old",
            "iris-overlay.err.log.old", "iris-overlay.out.log.old" };

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            AppInfo.Chrome(Handle);
        }

        public LogForm(string proyek)
        {
            dir = Directory.Exists(Path.Combine(proyek, "storage", "logs")) ? Path.Combine(proyek, "storage", "logs") : proyek;
            Text = "Log layanan Iris";
            AutoScaleMode = AutoScaleMode.Dpi;
            AutoScaleDimensions = new SizeF(96F, 96F);
            ClientSize = new Size(820, 520);
            MinimumSize = new Size(600, 360);
            StartPosition = FormStartPosition.CenterParent;
            BackColor = Theme.Bg; ForeColor = Theme.Text;
            Font = new Font("Segoe UI", 9.5F);
            try { Icon = Res.AppIcon(); } catch { }

            Panel top = new Panel(); top.Dock = DockStyle.Top; top.Height = 46; top.BackColor = Theme.Bg;
            cb = new ComboBox(); cb.DropDownStyle = ComboBoxStyle.DropDownList; cb.SetBounds(14, 10, 250, 26);
            cb.BackColor = Theme.Panel; cb.ForeColor = Theme.Text; cb.FlatStyle = FlatStyle.Flat;
            bool any = false;
            foreach (string n in Names)
                if (File.Exists(Path.Combine(dir, n))) { cb.Items.Add(n); any = true; }
            if (!any) foreach (string n in Names) if (!n.EndsWith(".old", StringComparison.Ordinal)) cb.Items.Add(n);
            cb.SelectedIndex = 0;
            cb.SelectedIndexChanged += delegate { lastText = null; LoadLog(); };

            cbLive = new CheckBox(); cbLive.Text = "Ikuti otomatis"; cbLive.Checked = true; cbLive.AutoSize = true;
            cbLive.Location = new Point(278, 13); cbLive.ForeColor = Theme.Text;

            Button bRe = new RBtn(); bRe.Text = "Muat ulang"; bRe.SetBounds(410, 9, 110, 28);
            bRe.FlatStyle = FlatStyle.Flat; bRe.FlatAppearance.BorderSize = 0; bRe.BackColor = Theme.BtnDoctor; bRe.ForeColor = Color.White; bRe.Cursor = Cursors.Hand;
            bRe.Click += delegate { lastText = null; LoadLog(); };

            Button bOpen = new RBtn(); bOpen.Text = "Buka di Notepad"; bOpen.SetBounds(530, 9, 140, 28);
            bOpen.FlatStyle = FlatStyle.Flat; bOpen.FlatAppearance.BorderSize = 0; bOpen.BackColor = Theme.BtnDoctor; bOpen.ForeColor = Color.White; bOpen.Cursor = Cursors.Hand;
            bOpen.Click += delegate
            {
                string n = cb.SelectedItem as string;
                if (n == null) return;
                string p = Path.Combine(dir, n);
                try { if (File.Exists(p)) Process.Start(AppInfo.Sys32("notepad.exe"), "\"" + p + "\""); } catch { }
            };
            top.Controls.Add(cb); top.Controls.Add(cbLive); top.Controls.Add(bRe); top.Controls.Add(bOpen);

            Label warn = new Label(); warn.Dock = DockStyle.Bottom; warn.Height = 26;
            warn.Text = "Catatan: log server memuat teks chat. Jangan dibagikan sembarangan. Yang ditampilkan: 64 KB terakhir.";
            warn.ForeColor = Theme.Amber; warn.Font = new Font("Segoe UI", 8.75F); warn.Padding = new Padding(14, 6, 0, 0);

            rt = new RichTextBox(); rt.ReadOnly = true; rt.Dock = DockStyle.Fill; rt.BorderStyle = BorderStyle.None;
            rt.BackColor = Theme.LogBg; rt.ForeColor = Theme.LogFg;
            rt.Font = new Font("Consolas", 9.5F); rt.WordWrap = false; rt.DetectUrls = false;

            Controls.Add(rt); Controls.Add(warn); Controls.Add(top);

            tm = new System.Windows.Forms.Timer(); tm.Interval = 2000;
            tm.Tick += delegate { if (cbLive.Checked) LoadLog(); };
            Shown += delegate { LoadLog(); tm.Start(); };
            FormClosed += delegate { tm.Stop(); tm.Dispose(); };
        }

        static string Tail(string path, int maxBytes)
        {
            using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            {
                long len = fs.Length;
                long start = Math.Max(0L, len - maxBytes);
                fs.Seek(start, SeekOrigin.Begin);
                byte[] buf = new byte[len - start];
                int read = 0;
                while (read < buf.Length)
                {
                    int r = fs.Read(buf, read, buf.Length - read);
                    if (r <= 0) break;
                    read += r;
                }
                string s = Encoding.UTF8.GetString(buf, 0, read);
                if (start > 0) { int nl = s.IndexOf('\n'); if (nl >= 0) s = s.Substring(nl + 1); }
                return s;
            }
        }

        void LoadLog()
        {
            string name = cb.SelectedItem as string;
            if (name == null) return;
            string path = Path.Combine(dir, name);
            string s;
            try { s = File.Exists(path) ? Tail(path, 65536) : "(berkas ini belum ada: layanan terkait belum pernah dijalankan dari launcher)"; }
            catch (Exception ex) { s = "(tidak bisa dibaca: " + ex.Message + ")"; }
            if (s == lastText) return;
            lastText = s;
            rt.Text = s;
            rt.SelectionStart = rt.TextLength; rt.ScrollToCaret();
        }
    }

    class UpdInfo
    {
        public string Key = "", Ins = "", Lat = "", Status = "", Note = "";
    }

    // Daftar komponen + versi terpasang/terbaru; pengguna mencentang yang mau di-update.
    class UpdateForm : Form
    {
        public List<string> Selected = new List<string>();
        public bool Pulihkan;
        CheckBox[] cbs;
        string[] keys;

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            AppInfo.Chrome(Handle);
        }

        static UpdInfo Find(List<UpdInfo> l, string key)
        {
            foreach (UpdInfo u in l) if (u.Key == key) return u;
            return null;
        }

        static string Headline(UpdInfo u)
        {
            if (u == null) return "Belum dicek";
            string v = "";
            if (u.Ins.Length > 0 && u.Lat.Length > 0) v = "   " + u.Ins + "  \u2192  " + u.Lat;
            else if (u.Ins.Length > 0) v = "   terpasang " + u.Ins;
            else if (u.Lat.Length > 0) v = "   terbaru " + u.Lat;
            switch (u.Status)
            {
                case "update": return "Update tersedia" + v;
                case "terbaru": return "Sudah terbaru" + v;
                case "unknown": return "Versi terpasang tidak terbaca" + v;
                case "major": return u.Key == "overlaymayor" ? "Ada versi mayor (opsional, bisa mengubah perilaku overlay)" : "Ada versi baru (pasang manual)";
                case "tidakada": return "Tidak terpasang / tidak ditemukan";
                case "skip": return "Dilewati";
                default: return "Gagal dicek";
            }
        }

        static void Flat(Button b, Color c)
        {
            b.FlatStyle = FlatStyle.Flat; b.FlatAppearance.BorderSize = 0;
            b.BackColor = c; b.ForeColor = Color.White; b.Cursor = Cursors.Hand;
        }

        public UpdateForm(List<UpdInfo> infos, string[] keyList, string[] names, DateTime checkedAt, bool adaBackup)
        {
            keys = keyList;
            Text = "Update komponen Iris";
            AutoScaleMode = AutoScaleMode.Dpi;
            AutoScaleDimensions = new SizeF(96F, 96F);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false; MinimizeBox = false;
            StartPosition = FormStartPosition.CenterParent;
            int rowH = 56;
            ClientSize = new Size(740, 106 + keys.Length * rowH + 64);
            BackColor = Theme.Bg; ForeColor = Theme.Text;
            Font = new Font("Segoe UI", 9.5F);
            try { Icon = Res.AppIcon(); } catch { }

            Label h1 = new Label(); h1.AutoSize = true; h1.Location = new Point(20, 14);
            h1.Font = new Font("Segoe UI Semibold", 12F); h1.ForeColor = Theme.Text;
            h1.Text = "Pilih komponen yang mau di-update";
            Controls.Add(h1);
            Label h2 = new Label(); h2.AutoSize = false; h2.SetBounds(20, 42, 700, 40);
            h2.ForeColor = Theme.Muted;
            h2.Text = "Layanan yang sedang hidup dimatikan sebentar lalu dinyalakan lagi. Tugas /agen Hermes yang sedang jalan bisa terputus."
                + (checkedAt == DateTime.MinValue ? "" : "  Terakhir dicek " + checkedAt.ToString("HH:mm") + ".");
            Controls.Add(h2);

            cbs = new CheckBox[keys.Length];
            for (int i = 0; i < keys.Length; i++)
            {
                UpdInfo u = Find(infos, keys[i]);
                string st = u == null ? "none" : u.Status;
                bool can = st == "update" || st == "unknown" || (keys[i] == "overlaymayor" && st == "major");   // mayor: bisa dipilih, tidak tercentang otomatis
                Color c = st == "update" ? Theme.Amber
                    : st == "terbaru" ? Theme.Green
                    : (st == "galat" || st == "tidakada") ? Theme.Red : Theme.Muted;
                int y = 92 + i * rowH;

                CheckBox cb = new CheckBox(); cb.Text = ""; cb.AutoSize = false;
                cb.SetBounds(22, y + 4, 22, 22); cb.Enabled = can; cb.Checked = st == "update";
                cb.BackColor = Theme.Bg; cbs[i] = cb; Controls.Add(cb);

                Label n = new Label(); n.AutoSize = false; n.SetBounds(52, y + 3, 150, 24);
                n.Font = new Font("Segoe UI Semibold", 10.5F); n.ForeColor = can || st == "terbaru" ? Theme.Text : Theme.Muted;
                n.Text = names[i]; Controls.Add(n);

                Label hl = new Label(); hl.AutoSize = false; hl.SetBounds(206, y + 4, 520, 22);
                hl.ForeColor = c; hl.Text = Headline(u); Controls.Add(hl);

                Label nt = new Label(); nt.AutoSize = false; nt.SetBounds(52, y + 28, 674, 22);
                nt.ForeColor = Theme.Muted; nt.Font = new Font("Segoe UI", 8.75F);
                nt.Text = u == null ? "" : u.Note; Controls.Add(nt);
            }

            int by = ClientSize.Height - 50;
            Button ok = new RBtn(); ok.Text = "Update terpilih"; ok.SetBounds(20, by, 170, 36);
            Flat(ok, Theme.BtnStart); ok.Click += delegate { Pilih(); };
            Button re = new RBtn(); re.Text = "Cek ulang"; re.SetBounds(200, by, 110, 36);
            Flat(re, Theme.BtnDoctor); re.DialogResult = DialogResult.Retry;
            Button rw = new RBtn(); rw.Text = "Riwayat"; rw.SetBounds(320, by, 90, 36);
            Flat(rw, Theme.BtnDoctor); rw.Click += delegate { BukaRiwayat(); };
            Button tutup = new RBtn(); tutup.Text = "Tutup"; tutup.SetBounds(630, by, 90, 36);
            Flat(tutup, Theme.BtnDoctor); tutup.DialogResult = DialogResult.Cancel;
            Controls.Add(ok); Controls.Add(re); Controls.Add(rw); Controls.Add(tutup);
            if (adaBackup)
            {
                Button pv = new RBtn(); pv.Text = "Pulihkan VOICEVOX lama"; pv.SetBounds(420, by, 200, 36);
                Flat(pv, Theme.BtnStop); pv.Click += delegate { Pulihkan = true; DialogResult = DialogResult.Abort; Close(); };
                Controls.Add(pv);
            }
            CancelButton = tutup;
        }

        void BukaRiwayat()
        {
            string f = Res.HistoryFile();
            if (!File.Exists(f))
            {
                MessageBox.Show(this, "Belum ada riwayat update.", "Riwayat", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            try { Process.Start(AppInfo.Sys32("notepad.exe"), "\"" + f + "\""); }
            catch (Exception ex) { MessageBox.Show(this, ex.Message, "Riwayat"); }
        }

        void Pilih()
        {
            Selected.Clear();
            for (int i = 0; i < cbs.Length; i++)
                if (cbs[i].Enabled && cbs[i].Checked) Selected.Add(keys[i]);
            if (Selected.Count == 0)
            {
                MessageBox.Show(this, "Belum ada komponen yang dicentang.", "Update", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            DialogResult = DialogResult.OK;
            Close();
        }
    }

    // v1.4: riwayat kejadian (start / stop / berhenti sendiri / pulih otomatis) disimpan di %APPDATA%\IrisLauncher\events.log
    static class History
    {
        static readonly object gate = new object();

        public static string FilePath()
        {
            string b = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
            if (string.IsNullOrEmpty(b)) b = Path.GetTempPath();
            return Path.Combine(Path.Combine(b, "IrisLauncher"), "events.log");
        }

        public static void Add(string text)
        {
            if (string.IsNullOrEmpty(text)) return;
            try
            {
                lock (gate)
                {
                    string f = FilePath();
                    Directory.CreateDirectory(Path.GetDirectoryName(f));
                    File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "|" + text.Replace("\r", " ").Replace("\n", " ") + "\r\n", Encoding.UTF8);
                }
            }
            catch { }
        }

        public static string[] ReadAll()
        {
            try { lock (gate) { if (File.Exists(FilePath())) return File.ReadAllLines(FilePath(), Encoding.UTF8); } }
            catch { }
            return new string[0];
        }

        // Simpan paling banyak 800 baris terakhir (dipanggil sekali saat launcher dibuka).
        public static void Trim()
        {
            try
            {
                lock (gate)
                {
                    string f = FilePath();
                    if (!File.Exists(f) || new FileInfo(f).Length < 200 * 1024) return;
                    string[] all = File.ReadAllLines(f, Encoding.UTF8);
                    if (all.Length <= 800) return;
                    string[] keep = new string[800];
                    Array.Copy(all, all.Length - 800, keep, 0, 800);
                    File.WriteAllLines(f, keep, Encoding.UTF8);
                }
            }
            catch { }
        }

        public static void Clear()
        {
            try { lock (gate) { if (File.Exists(FilePath())) File.Delete(FilePath()); } } catch { }
        }
    }

    class HistoryForm : Form
    {
        static readonly Regex Kode = new Regex(@"kode (-?\d+)", RegexOptions.Compiled);
        readonly RichTextBox rt = new RichTextBox();

        public HistoryForm()
        {
            Text = "Riwayat kejadian";
            AutoScaleMode = AutoScaleMode.Dpi; AutoScaleDimensions = new SizeF(96F, 96F);
            ClientSize = new Size(680, 500); MinimumSize = new Size(480, 320);
            StartPosition = FormStartPosition.CenterParent; ShowInTaskbar = false;
            BackColor = Theme.Bg; ForeColor = Theme.Text; Font = new Font("Segoe UI", 9.5F);
            try { Icon = Res.AppIcon(); } catch { }

            rt.ReadOnly = true; rt.BorderStyle = BorderStyle.None; rt.DetectUrls = false;
            rt.BackColor = Theme.LogBg; rt.ForeColor = Theme.LogFg; rt.Font = new Font("Consolas", 9.5F); rt.Dock = DockStyle.Fill;
            Panel pad = new Panel(); pad.Dock = DockStyle.Fill; pad.BackColor = Theme.LogBg; pad.Padding = new Padding(12, 10, 6, 10);
            pad.Controls.Add(rt);

            Panel bar = new Panel(); bar.Dock = DockStyle.Bottom; bar.Height = 50; bar.BackColor = Theme.Bg;
            RBtn bCopy = MakeBtn("Salin", Theme.BtnDoctor, 100);
            RBtn bClear = MakeBtn("Hapus riwayat", Theme.BtnStop, 150);
            RBtn bClose = MakeBtn("Tutup", Theme.BtnDoctor, 100);
            bCopy.Click += delegate { try { Clipboard.SetText(rt.Text); } catch { } };
            bClear.Click += delegate
            {
                if (MessageBox.Show(this, "Hapus seluruh riwayat kejadian?", "Riwayat kejadian", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes)
                { History.Clear(); Fill(); }
            };
            bClose.Click += delegate { Close(); };
            CancelButton = bClose;   // Esc menutup jendela riwayat
            bar.Controls.Add(bCopy); bar.Controls.Add(bClear); bar.Controls.Add(bClose);
            EventHandler place = delegate
            {
                bClose.Location = new Point(bar.Width - bClose.Width - 14, 10);
                bClear.Location = new Point(bClose.Left - bClear.Width - 8, 10);
                bCopy.Location = new Point(bClear.Left - bCopy.Width - 8, 10);
            };
            bar.Resize += place; place(null, EventArgs.Empty);

            Controls.Add(pad); Controls.Add(bar);
            pad.BringToFront();   // yang mengisi ruang harus paling depan di urutan z supaya ditata paling akhir
            // Isi setelah jendela tampil: pewarnaan RichTextBox yang belum punya handle bisa hilang.
            Shown += delegate { Fill(); };
        }

        internal static RBtn MakeBtn(string text, Color c, int w)
        {
            RBtn b = new RBtn(); b.Text = text; b.Size = new Size(w, 30);
            b.FlatStyle = FlatStyle.Flat; b.FlatAppearance.BorderSize = 0;
            b.BackColor = c; b.ForeColor = Color.White; b.Cursor = Cursors.Hand; b.Font = new Font("Segoe UI Semibold", 9.5F);
            return b;
        }

        void Put(string t, Color c)
        {
            rt.SelectionStart = rt.TextLength; rt.SelectionLength = 0;
            rt.SelectionColor = c; rt.AppendText(t);
        }

        // Terbaru di atas; judul tanggal setiap ganti hari; baris gagal merah, berhenti sendiri kuning, selesai kode 0 hijau.
        void Fill()
        {
            rt.Clear();
            string[] all = History.ReadAll();
            if (all.Length == 0) { Put("Belum ada kejadian tercatat.\r\n", Theme.Muted); return; }
            string day = "";
            for (int i = all.Length - 1; i >= 0 && all.Length - i <= 400; i--)
            {
                string ln = all[i];
                int bar = ln.IndexOf('|');
                if (bar < 19) continue;
                string ts = ln.Substring(0, bar), txt = ln.Substring(bar + 1);
                string d = ts.Substring(0, 10), tm = ts.Length >= 19 ? ts.Substring(11, 8) : ts;
                if (d != day) { day = d; Put((rt.TextLength > 0 ? "\r\n" : "") + "=== " + d + " ===\r\n", Theme.Accent); }
                Color c = rt.ForeColor;
                Match m = Kode.Match(txt);
                if (m.Success) c = m.Groups[1].Value == "0" ? Theme.Green : Theme.Red;
                else if (txt.IndexOf("berhenti sendiri", StringComparison.OrdinalIgnoreCase) >= 0) c = Theme.Amber;
                else if (txt.IndexOf("GAGAL", StringComparison.OrdinalIgnoreCase) >= 0) c = Theme.Red;
                Put(tm + "  ", Theme.Dim);
                Put(txt + "\r\n", c);
            }
            rt.SelectionStart = 0; rt.SelectionLength = 0; rt.ScrollToCaret();
        }
    }

    // v1.4: laporan Doctor yang mudah dipindai: ringkasan jumlah, bagian "Perlu perhatian" di atas, lalu semua pemeriksaan per bagian.
    class DoctorForm : Form
    {
        static readonly Regex Row = new Regex(@"^\[(OK|INFO|WARN|GAGAL)\s*\]\s*(.*)$", RegexOptions.Compiled);

        class Item { public string Level, Msg, Hint, Section; }

        readonly RichTextBox rt = new RichTextBox();

        public DoctorForm(List<string> lines, Action copy)
        {
            Text = "Laporan Doctor";
            AutoScaleMode = AutoScaleMode.Dpi; AutoScaleDimensions = new SizeF(96F, 96F);
            ClientSize = new Size(720, 560); MinimumSize = new Size(520, 360);
            StartPosition = FormStartPosition.CenterParent; ShowInTaskbar = false;
            BackColor = Theme.Bg; ForeColor = Theme.Text; Font = new Font("Segoe UI", 9.5F);
            try { Icon = Res.AppIcon(); } catch { }

            List<Item> items = new List<Item>();
            string section = "";
            foreach (string raw in lines)
            {
                string l = raw ?? "";
                if (l.StartsWith("== ")) { section = l.Substring(3).Trim(); continue; }
                Match m = Row.Match(l);
                if (m.Success)
                {
                    Item it = new Item(); it.Level = m.Groups[1].Value; it.Msg = m.Groups[2].Value.TrimEnd(); it.Section = section;
                    items.Add(it);
                }
                else if (l.TrimStart().StartsWith("->") && items.Count > 0)
                    items[items.Count - 1].Hint = l.TrimStart().Substring(2).Trim();
            }
            int nOk = 0, nInfo = 0, nWarn = 0, nFail = 0;
            foreach (Item it in items)
            {
                if (it.Level == "OK") nOk++; else if (it.Level == "INFO") nInfo++; else if (it.Level == "WARN") nWarn++; else nFail++;
            }

            // ringkasan jumlah di atas
            Panel top = new Panel(); top.Dock = DockStyle.Top; top.Height = 56; top.BackColor = Theme.Panel;
            Label verdict = new Label(); verdict.AutoSize = false; verdict.Location = new Point(16, 0); verdict.Size = new Size(300, 56);
            verdict.TextAlign = ContentAlignment.MiddleLeft; verdict.BackColor = Theme.Panel;
            verdict.Font = new Font("Segoe UI Semibold", 13F);
            if (items.Count == 0) { verdict.Text = "Belum ada hasil"; verdict.ForeColor = Theme.Muted; }
            else if (nFail > 0) { verdict.Text = "Ada yang gagal"; verdict.ForeColor = Theme.Red; }
            else if (nWarn > 0) { verdict.Text = "Ada peringatan"; verdict.ForeColor = Theme.Amber; }
            else { verdict.Text = "Semuanya sehat"; verdict.ForeColor = Theme.Green; }
            Label counts = new Label(); counts.AutoSize = false; counts.Size = new Size(360, 56); counts.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            counts.Location = new Point(top.Width - 376, 0); counts.TextAlign = ContentAlignment.MiddleRight; counts.BackColor = Theme.Panel;
            counts.ForeColor = Theme.Muted; counts.Font = new Font("Segoe UI", 10F);
            counts.Text = nOk + " OK   \u2022   " + nWarn + " peringatan   \u2022   " + nFail + " gagal   \u2022   " + nInfo + " info";
            top.Controls.Add(verdict); top.Controls.Add(counts);

            rt.ReadOnly = true; rt.BorderStyle = BorderStyle.None; rt.DetectUrls = false;
            rt.BackColor = Theme.LogBg; rt.ForeColor = Theme.LogFg; rt.Font = new Font("Consolas", 10F); rt.Dock = DockStyle.Fill;
            Panel pad = new Panel(); pad.Dock = DockStyle.Fill; pad.BackColor = Theme.LogBg; pad.Padding = new Padding(14, 10, 6, 10);
            pad.Controls.Add(rt);

            Panel bar = new Panel(); bar.Dock = DockStyle.Bottom; bar.Height = 50; bar.BackColor = Theme.Bg;
            RBtn bCopy = HistoryForm.MakeBtn("Salin (disamarkan)", Theme.BtnDoctor, 170);
            RBtn bClose = HistoryForm.MakeBtn("Tutup", Theme.BtnDoctor, 100);
            bCopy.Click += delegate { if (copy != null) copy(); };
            bClose.Click += delegate { Close(); };
            CancelButton = bClose;
            bar.Controls.Add(bCopy); bar.Controls.Add(bClose);
            EventHandler place = delegate
            {
                bClose.Location = new Point(bar.Width - bClose.Width - 14, 10);
                bCopy.Location = new Point(bClose.Left - bCopy.Width - 8, 10);
            };
            bar.Resize += place; place(null, EventArgs.Empty);

            Controls.Add(pad); Controls.Add(bar); Controls.Add(top);
            pad.BringToFront();
            Shown += delegate { Render(items, nWarn + nFail); };
        }

        void Put(string t, Color c)
        {
            rt.SelectionStart = rt.TextLength; rt.SelectionLength = 0;
            rt.SelectionColor = c; rt.AppendText(t);
        }

        static string Mark(string level) { return level == "OK" ? "\u2713" : (level == "GAGAL" ? "\u2717" : (level == "WARN" ? "\u25B2" : "\u2022")); }
        static Color Col(string level) { return level == "OK" ? Theme.Green : (level == "GAGAL" ? Theme.Red : (level == "WARN" ? Theme.Amber : Theme.Muted)); }

        void Row1(Item it, bool withSection)
        {
            Put("  " + Mark(it.Level) + "  ", Col(it.Level));
            Put(it.Msg + (withSection && it.Section.Length > 0 ? "   [" + it.Section + "]" : "") + "\r\n", it.Level == "INFO" ? Theme.Muted : rt.ForeColor);
            if (!string.IsNullOrEmpty(it.Hint)) Put("       \u2192 " + it.Hint + "\r\n", Theme.Dim);
        }

        void Render(List<Item> items, int problems)
        {
            rt.Clear();
            if (items.Count == 0) { Put("Jalankan Doctor dulu, lalu buka laporan ini lagi.\r\n", Theme.Muted); return; }
            if (problems > 0)
            {
                Put("Perlu perhatian\r\n", Theme.Accent);
                foreach (Item it in items) if (it.Level == "GAGAL") Row1(it, true);
                foreach (Item it in items) if (it.Level == "WARN") Row1(it, true);
                Put("\r\n", rt.ForeColor);
            }
            string cur = null;
            foreach (Item it in items)
            {
                if (it.Section != cur) { cur = it.Section; Put((rt.TextLength > 0 ? "\r\n" : "") + (cur.Length > 0 ? cur : "Umum") + "\r\n", Theme.Accent); }
                Row1(it, false);
            }
            rt.SelectionStart = 0; rt.SelectionLength = 0; rt.ScrollToCaret();
        }
    }

    class Probe
    {
        public bool Wsl, Voice, Router, Hermes, Server, Overlay;
        public long WslMB, OverlayMB;
        public int RamPct = -1;
        public int VoiceMs = -1, RouterMs = -1, HermesMs = -1, ServerMs = -1;   // v1.4: waktu respons /ping tiap layanan (ms), -1 = tidak ada
    }

    // v1.4: satu baris log yang disimpan terpisah dari RichTextBox supaya bisa difilter (cari teks / hanya masalah).
    class LogEntry
    {
        public string Text;
        public Color Color;
        public bool Problem;   // peringatan atau galat
    }

    // v1.4: grafik garis mini untuk riwayat RAM sistem (60 sampel terakhir, satu sampel tiap probe).
    class Sparkline : Control
    {
        const int Max = 60;
        readonly List<int> vals = new List<int>();

        public Sparkline()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
        }

        public void Add(int pct)
        {
            if (pct < 0) return;
            if (pct > 100) pct = 100;
            vals.Add(pct);
            if (vals.Count > Max) vals.RemoveAt(0);
            Invalidate();
        }

        public int Last { get { return vals.Count == 0 ? -1 : vals[vals.Count - 1]; } }

        public string Summary()
        {
            if (vals.Count == 0) return "Belum ada data.";
            int mn = 100, mx = 0, sum = 0;
            foreach (int v in vals) { if (v < mn) mn = v; if (v > mx) mx = v; sum += v; }
            return "RAM sistem, " + vals.Count + " sampel terakhir: sekarang " + vals[vals.Count - 1] + "%, rata-rata " + (sum / vals.Count) + "%, terendah " + mn + "%, tertinggi " + mx + "%.";
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Parent != null ? Parent.BackColor : Theme.Bg);
            if (vals.Count < 2 || Width < 12 || Height < 8) return;
            int last = vals[vals.Count - 1];
            Color c = last >= 90 ? Theme.Red : (last >= 80 ? Theme.Amber : Theme.Accent);
            float w = Width - 2, h = Height - 4;
            PointF[] pts = new PointF[vals.Count];
            for (int i = 0; i < vals.Count; i++)
            {
                // rata kanan: sampel terbaru selalu di tepi kanan
                float x = 1 + w - w * (vals.Count - 1 - i) / (Max - 1);
                float y = 2 + h - h * vals[i] / 100F;
                pts[i] = new PointF(x, y);
            }
            PointF[] poly = new PointF[pts.Length + 2];
            Array.Copy(pts, poly, pts.Length);
            poly[pts.Length] = new PointF(pts[pts.Length - 1].X, Height - 1);
            poly[pts.Length + 1] = new PointF(pts[0].X, Height - 1);
            using (SolidBrush fb = new SolidBrush(Color.FromArgb(45, c))) g.FillPolygon(fb, poly);
            using (Pen pen = new Pen(c, 1.6F)) g.DrawLines(pen, pts);
            using (SolidBrush db = new SolidBrush(c)) g.FillEllipse(db, pts[pts.Length - 1].X - 2.5F, pts[pts.Length - 1].Y - 2.5F, 5F, 5F);
        }
    }

    // HUD (khusus tema cyber): cincin RAM di tengah, enam chip layanan di kiri dan kanan, dihubungkan garis neon yang mengalir.
    // Chip tetap ServiceChip yang sama (klik kiri / kanan tidak berubah); panel ini hanya mengatur letaknya dan menggambar cincin.
    class HudPanel : Control
    {
        ServiceChip[] chips;
        int ramPct = -1, on, total = 6;
        float ang, phase;
        bool busy;
        readonly System.Windows.Forms.Timer anim = new System.Windows.Forms.Timer();
        Font bigFont, smallFont;   // v1.4.1: dibuat menurut ukuran cincin (satuan piksel) supaya tidak terpotong
        float fontK = -1F;
        static readonly Color[] Ident = new Color[] {
            ColorTranslator.FromHtml("#22F0FF"), ColorTranslator.FromHtml("#FF4FD8"), ColorTranslator.FromHtml("#FFC43D"),
            ColorTranslator.FromHtml("#5CFFB0"), ColorTranslator.FromHtml("#A78BFA"), ColorTranslator.FromHtml("#FF8A3D") };
        static readonly float[] Ang = new float[] { 215F, 180F, 145F, -35F, 0F, 35F };

        public bool Busy { get { return busy; } set { busy = value; } }

        public HudPanel()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            BackColor = Theme.Bg;
            anim.Interval = 50;
            anim.Tick += delegate
            {
                Form fm = FindForm();
                if (!Visible || fm == null || fm.WindowState == FormWindowState.Minimized || !fm.Visible) return;
                ang = (ang + (busy ? 2.4F : 0.8F)) % 360F;
                phase += 0.6F;
                if (IsHandleCreated) Invalidate(Mid());
            };
        }

        protected override void OnVisibleChanged(EventArgs e)
        {
            base.OnVisibleChanged(e);
            if (Visible) anim.Start(); else anim.Stop();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { anim.Dispose(); if (bigFont != null) bigFont.Dispose(); if (smallFont != null) smallFont.Dispose(); }
            base.Dispose(disposing);
        }

        public void Attach(ServiceChip[] c)
        {
            chips = c;
            for (int i = 0; i < c.Length; i++) { c[i].Dock = DockStyle.None; Controls.Add(c[i]); }
            PlaceChips();
        }

        public void SetData(int ram, int onCount, int tot)
        {
            ramPct = ram; on = onCount; total = tot;
            if (IsHandleCreated) Invalidate(Mid());
        }

        int Rad() { return Math.Max(30, Math.Min(Height / 2 - 6, 124)); }
        int ChipW() { return Math.Max(140, Math.Min(240, Width / 2 - Rad() - 36)); }
        Rectangle Mid() { int m = ChipW() + 14; return new Rectangle(m, 0, Math.Max(1, Width - 2 * m), Height); }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            PlaceChips();
        }

        void PlaceChips()
        {
            if (chips == null || Width < 50 || Height < 50) return;
            int cw = ChipW();
            int ch = Math.Max(30, Math.Min(66, (Height - 24) / 3 - 6));
            int gap = Math.Max(4, (Height - 3 * ch) / 4);
            for (int i = 0; i < chips.Length; i++)
            {
                int row = i % 3;
                chips[i].SetBounds(i < 3 ? 14 : Width - 14 - cw, gap + row * (ch + gap), cw, ch);
            }
        }

        static Color Mix(Color a, Color b, float t)
        {
            return Color.FromArgb((int)(a.R + (b.R - a.R) * t), (int)(a.G + (b.G - a.G) * t), (int)(a.B + (b.B - a.B) * t));
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.Clear(Theme.Bg);
            using (Pen gp = new Pen(Color.FromArgb(16, Theme.Accent), 1F))
            {
                int oy = (26 - (Top % 26)) % 26;   // sejajarkan dengan kisi di tabel utama
                for (int gx = 0; gx < Width; gx += 26) g.DrawLine(gp, gx, 0, gx, Height);
                for (int gy = oy; gy < Height; gy += 26) g.DrawLine(gp, 0, gy, Width, gy);
            }
            if (chips == null || Width < 300 || Height < 100) return;
            try { DrawRing(g); DrawLinks(g); } catch { }
        }

        void DrawRing(Graphics g)
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            int R = Rad();
            float cx = Width / 2F, cy = Height / 2F, K = R / 170F;

            // sapuan radar di belakang cincin (ekor memudar)
            Rectangle rr = new Rectangle((int)(cx - R), (int)(cy - R), 2 * R, 2 * R);
            float sw = ang * 5F;
            for (int i = 0; i < 14; i++)
                using (SolidBrush rb = new SolidBrush(Color.FromArgb(Math.Max(0, 46 - i * 3), Theme.Accent)))
                    g.FillPie(rb, rr, sw - i * 5F - 5F, 5.6F);

            // cincin tick luar (berputar pelan)
            using (Pen major = new Pen(Color.FromArgb(200, 196, 181, 253), 2F))
            using (Pen minor = new Pen(Color.FromArgb(120, 75, 61, 134), 1F))
            {
                for (int i = 0; i < 72; i++)
                {
                    double a = (i * 5F + ang) * Math.PI / 180.0;
                    bool m = (i % 6) == 0;
                    float r1 = (m ? 158F : 162F) * K, r2 = 170F * K;
                    g.DrawLine(m ? major : minor,
                        cx + (float)(r1 * Math.Cos(a)), cy + (float)(r1 * Math.Sin(a)),
                        cx + (float)(r2 * Math.Cos(a)), cy + (float)(r2 * Math.Sin(a)));
                }
            }

            // cincin titik-titik ungu
            float rd = 146F * K;
            using (Pen dp = new Pen(Color.FromArgb(120, 167, 139, 250), 1F))
            {
                dp.DashStyle = DashStyle.Dot;
                g.DrawEllipse(dp, cx - rd, cy - rd, 2 * rd, 2 * rd);
            }

            // alur RAM + busur terisi (gradasi cyan ke magenta; amber ke merah bila RAM >= 90%)
            float ra = 126F * K, rw = Math.Max(5F, 12F * K);
            using (Pen bp = new Pen(Color.FromArgb(255, 42, 33, 70), rw))
                g.DrawEllipse(bp, cx - ra, cy - ra, 2 * ra, 2 * ra);
            float sweep = ramPct < 0 ? 0F : Math.Min(100, ramPct) * 3.6F;
            if (sweep > 0.5F)
            {
                RectangleF ar = new RectangleF(cx - ra, cy - ra, 2 * ra, 2 * ra);
                Color c1 = Theme.Accent, c2 = Theme.Line2;
                if (ramPct >= 90) { c1 = Theme.Amber; c2 = Theme.Red; }
                using (Pen glow = new Pen(Color.FromArgb(60, c1), rw + 8F))
                {
                    glow.StartCap = LineCap.Round; glow.EndCap = LineCap.Round;
                    g.DrawArc(glow, ar, -90F, sweep);
                }
                int n = Math.Max(1, (int)(sweep / 4F));
                float step = sweep / n;
                for (int i = 0; i < n; i++)
                    using (Pen sp = new Pen(Mix(c1, c2, (i + 0.5F) / n), rw))
                        g.DrawArc(sp, ar, -90F + i * step, step + 0.8F);
            }

            // cincin orbit amber dengan satelit (berputar berlawanan arah)
            float ro = 104F * K;
            using (Pen op = new Pen(Color.FromArgb(150, Theme.Amber), 1F))
            {
                op.DashStyle = DashStyle.Custom; op.DashPattern = new float[] { 14F, 5F, 3F, 5F }; op.DashOffset = -ang * 0.5F;
                g.DrawEllipse(op, cx - ro, cy - ro, 2 * ro, 2 * ro);
            }
            float oa = (float)((-ang * 3F - 90F) * Math.PI / 180.0);
            float ox = cx + (float)(ro * Math.Cos(oa)), oy = cy + (float)(ro * Math.Sin(oa));
            float dr = Math.Max(2.5F, 4.5F * K), dr2 = Math.Max(5F, 9F * K);
            using (SolidBrush ob = new SolidBrush(Theme.Amber)) g.FillEllipse(ob, ox - dr, oy - dr, 2 * dr, 2 * dr);
            using (Pen op2 = new Pen(Color.FromArgb(130, Theme.Amber), 1F)) g.DrawEllipse(op2, ox - dr2, oy - dr2, 2 * dr2, 2 * dr2);

            // cakram dalam + teks tengah
            float ri = 86F * K, rg = 60F * K;
            using (SolidBrush ib = new SolidBrush(Theme.LogBg)) g.FillEllipse(ib, cx - ri, cy - ri, 2 * ri, 2 * ri);
            using (SolidBrush gb = new SolidBrush(Color.FromArgb(30, Theme.Accent))) g.FillEllipse(gb, cx - rg, cy - rg, 2 * rg, 2 * rg);
            using (Pen ip = new Pen(Color.FromArgb(150, Theme.Accent), 1F)) g.DrawEllipse(ip, cx - ri, cy - ri, 2 * ri, 2 * ri);

            if (bigFont == null || Math.Abs(fontK - K) > 0.01F)
            {
                if (bigFont != null) bigFont.Dispose();
                if (smallFont != null) smallFont.Dispose();
                bigFont = new Font(Theme.CyberFamily, Math.Max(16F, 44F * K), FontStyle.Bold, GraphicsUnit.Pixel);
                smallFont = new Font(Theme.CyberFamily, Math.Max(9F, 14F * K), FontStyle.Bold, GraphicsUnit.Pixel);
                fontK = K;
            }
            TextFormatFlags tf = TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix | TextFormatFlags.NoClipping;
            string big = ramPct < 0 ? "--%" : ramPct + "%";
            Color bigC = ramPct >= 90 ? Theme.Red : Theme.Text;
            int bh = bigFont.Height, sh = smallFont.Height, gap = 2;
            int block = bh + gap + sh + sh;
            int top = (int)(cy - block / 2F);
            int tw = (int)(2 * rg + 24 * K);   // lebar teks mengikuti cakram dalam
            TextRenderer.DrawText(g, big, bigFont, new Rectangle((int)(cx - tw / 2F), top, tw, bh), bigC, tf);
            TextRenderer.DrawText(g, "RAM SISTEM", smallFont, new Rectangle((int)(cx - tw / 2F), top + bh + gap, tw, sh), Theme.Accent, tf);
            TextRenderer.DrawText(g, on + "/" + total + " HIDUP", smallFont, new Rectangle((int)(cx - tw / 2F), top + bh + gap + sh, tw, sh),
                on > 0 ? Theme.Green : Theme.Muted, tf);
        }

        // garis neon dari tiap chip ke cincin; mengalir, warnanya mengikuti status chip
        void DrawLinks(Graphics g)
        {
            float cx = Width / 2F, cy = Height / 2F, rd = 146F * Rad() / 170F;
            for (int i = 0; i < chips.Length && i < 6; i++)
            {
                ServiceChip c = chips[i];
                ChipState st = c.State;
                bool left = i < 3;
                float sx = left ? c.Right : c.Left;
                float sy = c.Top + c.Height / 2F;
                double a = Ang[i] * Math.PI / 180.0;
                float tx = cx + (float)(rd * Math.Cos(a)), ty = cy + (float)(rd * Math.Sin(a));
                Color lc = st == ChipState.Err ? Theme.Red : Ident[i];
                int al = st == ChipState.On ? 215 : (st == ChipState.Busy ? ((((int)(phase / 4F)) % 2) == 0 ? 200 : 90) : (st == ChipState.Err ? 200 : 70));
                using (Pen p = new Pen(Color.FromArgb(al, lc), 1.5F))
                {
                    p.DashStyle = DashStyle.Custom; p.DashPattern = new float[] { 3F, 3F }; p.DashOffset = left ? -phase : phase;
                    g.DrawLines(p, new PointF[] { new PointF(sx, sy), new PointF(sx + (left ? 18F : -18F), sy), new PointF(tx, ty) });
                }
                using (SolidBrush b = new SolidBrush(Color.FromArgb(Math.Min(255, al + 20), lc)))
                    g.FillEllipse(b, tx - 3.5F, ty - 3.5F, 7F, 7F);
                if (st == ChipState.On)
                    using (Pen hp = new Pen(Color.FromArgb(70, lc), 1F)) g.DrawEllipse(hp, tx - 7F, ty - 7F, 14F, 14F);
            }
        }
    }

    class MainForm : Form
    {
        Settings cfg;
        ServiceChip[] chips = new ServiceChip[6];
        static readonly string[] ChipKey = new string[] { "wsl", "voicevox", "router", "hermes", "server", "overlay" };
        static readonly string[] ChipName = new string[] { "WSL", "VOICEVOX", "9Router", "Hermes", "server.py", "Overlay" };
        static readonly string[] UpdKey = new string[] { "wsl", "voicevox", "router", "hermes", "server", "overlay", "apt", "launcher", "ffmpeg", "overlaymayor" };
        static readonly string[] UpdName = new string[] { "WSL", "VOICEVOX", "9Router", "Hermes", "server.py", "Overlay", "Paket Ubuntu (apt)", "Iris Launcher", "ffmpeg (CCTV)", "Overlay: versi mayor" };
        System.Windows.Forms.Timer updTimer;
        System.Windows.Forms.Timer abTimer;   // v121: cek cadangan mingguan
        string lastNotified = "";
        int busyChip = -1, errChip = -1;
        string busyCaption = "";
        ToolTip tip = new ToolTip();
        Button btnStart, btnStop, btnDoctor, btnCancel, btnSet, btnUpdate, btnBackup;
        List<UpdInfo> updInfos = new List<UpdInfo>();
        DateTime updChecked = DateTime.MinValue;
        int updCount;
        bool bgChecking;
        string[] chipTips;
        RichTextBox log;
        SummaryPill pill;
        HudPanel hud;   // tema cyber: cincin RAM + chip layanan di sekelilingnya
        static readonly int StatusH = Theme.Cyber ? 236 : 88;
        static readonly int MinH = Theme.Cyber ? 640 : 540;
        static readonly Color LogBg = Theme.LogBg;
        [DllImport("uxtheme.dll", CharSet = CharSet.Unicode)]
        static extern int SetWindowTheme(IntPtr hwnd, string app, string idlist);
        [DllImport("user32.dll")]
        static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, string lParam);
        const int WM_VSCROLL = 0x0115, SB_BOTTOM = 7;
        static readonly Regex LogAnsi = new Regex("\u001b\\[[0-9;?]*[ -/]*[@-~]|\u001b\\][^\u0007]*\u0007", RegexOptions.Compiled);
        static readonly Regex LogCtl = new Regex("[\\u0000-\\u0008\\u000B-\\u001F\\u007F]", RegexOptions.Compiled);

        // Bersihkan baris dari NUL / escape ANSI / karakter kontrol (keluaran wsl.exe, apt, npm, pip) dan ambil bagian setelah \r terakhir.
        static string CleanLogLine(string s)
        {
            if (string.IsNullOrEmpty(s)) return s ?? "";
            int cr = s.LastIndexOf('\r');
            if (cr >= 0 && cr < s.Length - 1) s = s.Substring(cr + 1); else s = s.Replace("\r", "");
            s = LogAnsi.Replace(s, "");
            s = LogCtl.Replace(s, "");
            return s.TrimEnd();
        }

        void LogToBottom()
        {
            try
            {
                if (!log.IsHandleCreated) return;
                log.SelectionStart = log.TextLength; log.SelectionLength = 0;
                SendMessage(log.Handle, WM_VSCROLL, (IntPtr)SB_BOTTOM, IntPtr.Zero);
                log.ScrollToCaret();
            }
            catch { }
        }

        // RichTextBox ReadOnly menolak SelectedText = "", jadi pemangkasan lama tidak pernah jalan dan log membengkak.
        void TrimLog()
        {
            if (log.TextLength <= 120000) return;
            bool ro = log.ReadOnly;
            try
            {
                log.ReadOnly = false;
                int cut = log.TextLength - 60000;
                int nl = log.Text.IndexOf('\n', cut);
                if (nl > 0) cut = nl + 1;
                log.Select(0, cut); log.SelectedText = "";
            }
            catch { }
            finally { log.ReadOnly = ro; }
        }

        StatusText lblStatus;
        System.Windows.Forms.Timer timer;
        volatile bool probing;
        bool busy;
        Process current;
        Probe last = new Probe();
        bool inRun;
        DateTime lastLine = DateTime.Now;
        bool closeNow, pendingCloseStop;   // closeNow: penutupan sudah diputuskan; pendingCloseStop: Stop-lalu-tutup menunggu proses yang sedang jalan
        string runTitle = "";
        HashSet<string> updKeys = null;                       // komponen yang sedang di-update (null = tidak sedang update)
        HashSet<int> sideChips = new HashSet<int>();          // chip yang sedang dimatikan di samping update
        EventWaitHandle stopEvt;           // sinyal dari 'IrisLauncher.exe --stop-all' (menu Keluar overlay)

        // ---- v1.1
        readonly bool startTray;           // dibuka dengan --tray (mis. dari Windows Startup)
        NotifyIcon tray;
        ContextMenuStrip trayMenu;
        bool trayHinted, seeded, exitRequested, chainCancel, hotkeyOn;
        int trayLevel = -1, hiddenTick;
        bool[] stable = new bool[6];
        int[] offCount = new int[6];
        DateTime[] lastRecover = new DateTime[6];
        DateTime lastRunEnd = DateTime.MinValue;
        List<string> doctorLines = new List<string>();
        Color doctorColor = Theme.BtnDoctor;
        Label lblRam;
        // ---- v1.4: uptime/latensi chip, grafik RAM, filter log, menu klik-kanan
        DateTime[] since = new DateTime[6];        // kapan chip pertama kali terlihat hidup oleh launcher (MinValue = mati)
        string[] tipCache = new string[6];
        List<LogEntry> logEntries = new List<LogEntry>();
        string logFilter = "";
        bool logOnlyProblems;
        TextBox txtFilter;
        Label lblLogCount;
        Button btnProblems;
        Sparkline spark;
        GradPanel headPanel;
        // v1.4: urutan boot bergaya terminal (tema cyberpunk), mengetik di kotak log
        System.Windows.Forms.Timer bootTimer;
        List<Func<string>> bootLines;
        string bootCur;
        int bootPos, bootWait;
        bool probed;   // sudah ada hasil probe pertama
        TableLayoutPanel mainTable;
        Control logTitleCtl, logWrapCtl;
        bool compact;
        Size fullClient = new Size(800, Theme.Cyber ? 740 : 660);
        System.Windows.Forms.Timer filterTimer;
        const int WM_SETREDRAW = 0x000B;
        Button btnPreset;
        LogForm logForm;
        EventWaitHandle showEvt;
        readonly string startPreset;      // dari --start <preset>; null = tidak ada
        DateTime ramTinggiSejak = DateTime.MinValue, ramTawarLagi = DateTime.MinValue;
        bool tawaranRam;                  // balon yang sedang tampil adalah tawaran hemat RAM
        const int HotkeyId = 0x1215;
        [DllImport("user32.dll")]
        static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);
        [DllImport("user32.dll")]
        static extern bool UnregisterHotKey(IntPtr hWnd, int id);

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            AppInfo.Chrome(Handle);
            ApplyHotkey();
        }

        protected override void OnHandleDestroyed(EventArgs e)
        {
            UnregHotkey();
            base.OnHandleDestroyed(e);
        }

        public MainForm(bool startTray, string startPreset)
        {
            this.startPreset = startPreset;
            this.startTray = startTray;
            cfg = Settings.Load();
            if (cfg.ProyekDariFolderExe)
            {
                // Launcher akan menjalankan server.py, Electron, run.exe dan npm dari folder proyek; jangan otomatis memercayai folder exe.
                DialogResult dr = MessageBox.Show(
                    "Folder proyek belum diatur, dan folder tempat IrisLauncher.exe berada berisi server.py:\r\n\r\n" + cfg.Proyek +
                    "\r\n\r\nLauncher akan menjalankan server.py, Electron, dan program lain dari folder ini. Pakai folder ini hanya bila kamu memercayainya.\r\n\r\nPakai folder ini sebagai proyek?",
                    "Iris Launcher", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2);
                if (dr == DialogResult.Yes) { cfg.ProyekDariFolderExe = false; try { cfg.Save(); } catch { } }
                else { cfg.Proyek = ""; cfg.ProyekDariFolderExe = false; }
            }
            if (startTray) WindowState = FormWindowState.Minimized;
            else Opacity = 0;   // v1.4: muncul dengan fade-in (lihat FadeIn di OnShown)

            Text = "Iris Launcher " + AppInfo.Version;
            AutoScaleMode = AutoScaleMode.Dpi;
            AutoScaleDimensions = new SizeF(96F, 96F);
            ClientSize = new Size(800, Theme.Cyber ? 740 : 660);
            MinimumSize = new Size(720, MinH);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Theme.Bg; ForeColor = Theme.Text;
            Font = new Font("Segoe UI", 9.5F);
            try { Icon = Res.AppIcon(); } catch { }

            TableLayoutPanel t = new TableLayoutPanel();
            mainTable = t;
            if (Theme.Cyber)
            {
                try { typeof(Control).GetProperty("DoubleBuffered", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic).SetValue(t, true, null); } catch { }
                t.Paint += delegate (object gs, PaintEventArgs ge)
                {
                    using (Pen gp = new Pen(Color.FromArgb(16, Theme.Accent), 1F))
                    {
                        for (int gx = 0; gx < t.Width; gx += 26) ge.Graphics.DrawLine(gp, gx, 0, gx, t.Height);
                        for (int gy = 0; gy < t.Height; gy += 26) ge.Graphics.DrawLine(gp, 0, gy, t.Width, gy);
                    }
                };
            }
            t.Dock = DockStyle.Fill; t.ColumnCount = 1; t.RowCount = 6;
            t.BackColor = Theme.Bg; t.Padding = new Padding(0);
            t.RowStyles.Add(new RowStyle(SizeType.Absolute, 100));
            t.RowStyles.Add(new RowStyle(SizeType.Absolute, StatusH));
            t.RowStyles.Add(new RowStyle(SizeType.Absolute, 76));
            t.RowStyles.Add(new RowStyle(SizeType.Absolute, 28));
            t.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
            t.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));
            Controls.Add(t);

            // 1. header
            headPanel = new GradPanel(); Panel head = headPanel; head.Dock = DockStyle.Fill; head.BackColor = Theme.Panel;
            PictureBox pb = new PictureBox(); pb.SetBounds(20, 14, 72, 72); pb.SizeMode = PictureBoxSizeMode.Zoom;
            try { pb.Image = Res.Logo(); } catch { }
            pb.BackColor = Color.Transparent;
            pb.Paint += delegate (object o, PaintEventArgs pe)
            {
                Rectangle rr = new Rectangle(1, 1, pb.Width - 3, pb.Height - 3);
                pe.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
                using (Pen ring = new Pen(Color.FromArgb(200, Theme.Accent), 2F)) pe.Graphics.DrawEllipse(ring, rr);
                // v1.4: busur terang berputar di cincin selama ada proses berjalan
                if (headPanel != null && headPanel.Busy)
                    using (Pen arc = new Pen(Color.FromArgb(240, Theme.Shine), 3F))
                    {
                        arc.StartCap = LineCap.Round; arc.EndCap = LineCap.Round;
                        pe.Graphics.DrawArc(arc, rr, headPanel.Angle, 100F);
                    }
            };
            headPanel.Animated += delegate { pb.Invalidate(); };
            Label title = new GlitchLabel(); title.Text = Theme.Cyber ? "IRIS LAUNCHER" : "Iris Launcher"; title.AutoSize = true;
            title.Font = new Font(Theme.Fam("Segoe UI Semibold"), 19F, Theme.Cyber ? FontStyle.Bold : FontStyle.Regular); title.ForeColor = Theme.Text; title.Location = new Point(104, 12);
            if (Theme.Cyber) { title.Padding = new Padding(6, 0, 6, 0); title.Location = new Point(98, 12); }
            title.BackColor = Color.Transparent;
            Label sub = new Label(); sub.Text = Theme.Cyber ? "// OVERLAY + HERMES + WSL // V" + AppInfo.Version : "Overlay  +  Hermes  +  WSL    \u2022    v" + AppInfo.Version; sub.AutoSize = true;
            if (Theme.Cyber) sub.Font = new Font(Theme.CyberFamily, 9.5F);
            sub.ForeColor = Theme.Accent; sub.Location = new Point(107, 58);
            sub.BackColor = Color.Transparent;
            btnSet = new RBtn(); btnSet.Text = "Pengaturan"; btnSet.Size = new Size(120, 34);
            btnSet.Location = new Point(head.Width - 120 - 20, 30);
            Style(btnSet, Theme.BtnDoctor); btnSet.Click += delegate { OpenSettings(); };
            pill = new SummaryPill(); pill.Size = new Size(150, 30); pill.Location = new Point(head.Width - 120 - 20 - 150 - 12, 32);
            lblRam = new Label(); lblRam.AutoSize = false; lblRam.Size = new Size(420, 20);
            lblRam.TextAlign = ContentAlignment.MiddleRight; lblRam.ForeColor = Theme.Muted;
            lblRam.Font = new Font("Segoe UI", 8.75F); lblRam.BackColor = Color.Transparent;
            lblRam.Location = new Point(head.Width - 420 - 32, 68);
            head.Controls.Add(pb); head.Controls.Add(title); head.Controls.Add(sub); head.Controls.Add(btnSet); head.Controls.Add(pill); head.Controls.Add(lblRam);
            head.Resize += delegate { btnSet.Left = head.Width - btnSet.Width - 20; pill.Left = btnSet.Left - pill.Width - 12; lblRam.Left = head.Width - lblRam.Width - 32; };
            t.Controls.Add(head, 0, 0);
            foreach (Control hc in new Control[] { head, pb, title, sub })
                hc.DoubleClick += delegate { SetCompact(!compact); };   // v1.4: klik ganda header = mode ringkas

            // 2. status: tiap chip bisa diklik (nyalakan / matikan hanya layanan itu)
            Panel stWrap = new Panel(); stWrap.Dock = DockStyle.Fill; stWrap.BackColor = Theme.Bg;
            TableLayoutPanel st = new TableLayoutPanel(); st.Dock = DockStyle.Fill; st.BackColor = Theme.Bg;
            st.ColumnCount = 6; st.RowCount = 1; st.Padding = new Padding(8, 0, 8, 6);
            for (int i = 0; i < 6; i++) st.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F / 6F));
            st.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            chipTips = new string[] {
                "WSL. Mati = semua layanan di dalamnya ikut mati.",
                "VOICEVOX :50021 (Windows, vv-engine + GPU; bila folder vv-engine tidak ada, di dalam WSL)", "9Router :20128 (di dalam WSL)", "Hermes :8642 (di dalam WSL)",
                "server.py :8765 (Windows)", "Overlay Electron (Windows)" };
            for (int i = 0; i < 6; i++)
            {
                ServiceChip c = new ServiceChip(); c.Title = ChipName[i]; if (!Theme.Cyber) c.Dock = DockStyle.Fill;
                c.Margin = new Padding(4); c.Caption = "Mati";
                int idx = i;
                // Control.Click ikut terpicu oleh klik kanan, jadi pakai MouseClick: kiri = nyalakan / matikan, kanan = menu (v1.4)
                c.MouseClick += delegate (object o, MouseEventArgs me)
                {
                    if (me.Button == MouseButtons.Left) Toggle(idx);
                    else if (me.Button == MouseButtons.Right) ShowChipMenu(idx);
                };
                tip.SetToolTip(c, ChipTipText(idx));
                chips[i] = c; if (!Theme.Cyber) st.Controls.Add(c, i, 0);
            }
            Label hint = new Label(); hint.Dock = DockStyle.Top; hint.Height = 26;
            hint.Text = "Klik salah satu status untuk menyalakan atau mematikan hanya layanan itu. Klik kanan untuk restart / buka di browser.";
            hint.ForeColor = Theme.Muted; hint.Font = new Font("Segoe UI", 8.75F);
            hint.Padding = new Padding(16, 7, 0, 0);
            if (Theme.Cyber)
            {
                hud = new HudPanel(); hud.Dock = DockStyle.Fill; hud.Attach(chips);
                tip.SetToolTip(hud, "Klik salah satu layanan untuk menyalakan atau mematikan hanya layanan itu. Klik kanan untuk restart / buka di browser.");
                t.Controls.Add(hud, 0, 1);
            }
            else { stWrap.Controls.Add(st); stWrap.Controls.Add(hint); t.Controls.Add(stWrap, 0, 1); }

            // 3. tombol aksi
            TableLayoutPanel bp = new TableLayoutPanel(); bp.Dock = DockStyle.Fill; bp.ColumnCount = 6; bp.RowCount = 1;
            bp.Padding = new Padding(8, 4, 8, 10);
            float[] bw = new float[] { 20F, 19F, 17F, 14F, 14F, 16F };
            for (int i = 0; i < 6; i++) bp.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, bw[i]));
            btnStart = ActionBtn("\u25B6  Start semua", Theme.BtnStart); btnStart.Click += delegate { DoStart(); };
            btnStop = ActionBtn("\u25A0  Stop semua", Theme.BtnStop); btnStop.Click += delegate { DoStop(); };
            btnDoctor = ActionBtn("\u2695  Doctor", Theme.BtnDoctor); btnDoctor.Click += delegate { DoDoctor(); };
            bp.Controls.Add(btnStart, 0, 0); bp.Controls.Add(btnStop, 1, 0);
            bp.Controls.Add(btnDoctor, 2, 0);
            btnPreset = ActionBtn("Preset  \u25BE", Theme.BtnDoctor);
            ContextMenuStrip presetMenu = NewMenu(); AddPresets(presetMenu.Items);
            btnPreset.Click += delegate { presetMenu.Show(btnPreset, new Point(0, btnPreset.Height)); };
            bp.Controls.Add(btnPreset, 3, 0);
            btnUpdate = ActionBtn("\u2191  Update", Theme.BtnDoctor); btnUpdate.Click += delegate { DoUpdate(); };
            bp.Controls.Add(btnUpdate, 4, 0);
            // Cadangan proyek + .env (iris-backup.ps1): cadangkan sekarang / pulihkan yang terakhir / lihat daftar
            btnBackup = ActionBtn("Cadangan  \u25BE", Theme.BtnDoctor); btnBackup.Font = new Font("Segoe UI Semibold", 10F);
            ContextMenuStrip backupMenu = NewMenu();
            backupMenu.Items.Add("Cadangkan sekarang", null, delegate { DoBackup("cadangkan"); });
            backupMenu.Items.Add("Pulihkan cadangan terakhir...", null, delegate { DoBackup("pulihkan"); });
            backupMenu.Items.Add("Lihat daftar cadangan", null, delegate { DoBackup("daftar"); });
            backupMenu.Items.Add(new ToolStripSeparator());
            ToolStripMenuItem abItem = new ToolStripMenuItem("Cadangan otomatis tiap 7 hari (simpan 5)");
            abItem.CheckOnClick = true; abItem.Checked = cfg.AutoCadangan;
            abItem.Click += delegate { cfg.AutoCadangan = abItem.Checked; try { cfg.Save(); } catch { } Log(cfg.AutoCadangan ? "Cadangan otomatis: nyala." : "Cadangan otomatis: mati."); };
            backupMenu.Items.Add(abItem);
            btnBackup.Click += delegate { backupMenu.Show(btnBackup, new Point(0, btnBackup.Height)); };
            bp.Controls.Add(btnBackup, 5, 0);
            tip.SetToolTip(btnBackup, "Salin proyek dan .env ke folder _cadangan (bertanggal), atau kembalikan yang terakhir");
            tip.SetToolTip(btnUpdate, "Cek dan pasang update WSL, VOICEVOX, 9Router, Hermes, paket server.py, overlay, paket Ubuntu, dan launcher");
            tip.SetToolTip(btnPreset, "Nyalakan sebagian layanan saja (Chat saja, Hemat RAM)");
            tip.SetToolTip(btnStart, "Nyalakan semuanya sekaligus");
            tip.SetToolTip(btnStop, "Matikan semuanya sekaligus");
            tip.SetToolTip(btnDoctor, "Periksa kondisi semua komponen");
            t.Controls.Add(bp, 0, 2);

            // 4. log
            log = new RichTextBox(); log.ReadOnly = true; log.ScrollBars = RichTextBoxScrollBars.Vertical;
            log.Dock = DockStyle.Fill; log.BackColor = LogBg; log.ForeColor = Theme.LogFg;
            log.Font = new Font("Consolas", 9.5F); log.BorderStyle = BorderStyle.None; log.DetectUrls = false;
            log.HandleCreated += delegate { try { SetWindowTheme(log.Handle, "DarkMode_Explorer", null); } catch { } };
            log.Resize += delegate { LogToBottom(); };
            log.VisibleChanged += delegate { if (log.Visible) LogToBottom(); };
            Panel logPad = new Panel(); logPad.Dock = DockStyle.Fill; logPad.BackColor = LogBg;
            logPad.Padding = new Padding(10, 8, 4, 8); logPad.Controls.Add(log);
            Panel logWrap = new Panel(); logWrap.Dock = DockStyle.Fill; logWrap.BackColor = Theme.Border;
            logWrap.Padding = new Padding(1); logWrap.Margin = new Padding(14, 0, 14, 0);
            logWrap.Controls.Add(logPad);
            Label logTitle = new Label(); logTitle.Dock = DockStyle.Fill; logTitle.Text = Theme.Cyber ? "// LOG AKTIVITAS" : "Log aktivitas";
            logTitle.Font = new Font("Segoe UI Semibold", 9.5F); logTitle.ForeColor = Theme.Accent;
            logTitle.Padding = new Padding(16, 6, 0, 0); logTitle.BackColor = Theme.Bg;
            log.SelectionColor = Theme.Muted;
            log.AppendText("Siap. Tekan Start semua untuk menyalakan layanan,\r\natau klik salah satu status di atas untuk satu layanan saja.\r\n");
            log.AppendText("Pintasan: F5 segarkan  \u2022  Ctrl+F cari log  \u2022  Ctrl+L bersihkan log  \u2022  Ctrl+M mode ringkas  \u2022  Ctrl+, pengaturan  \u2022  klik kanan status = menu.\r\n");
            log.SelectionColor = log.ForeColor;
            BuildLogBar(logTitle);
            t.Controls.Add(logTitle, 0, 3);
            t.Controls.Add(logWrap, 0, 4);
            logTitleCtl = logTitle; logWrapCtl = logWrap;

            // 5. bawah
            Panel bottom = new Panel(); bottom.Dock = DockStyle.Fill; bottom.BackColor = Theme.Bg;
            lblStatus = new StatusText(); lblStatus.SetBounds(18, 0, 300, 44);
            btnCancel = new RBtn(); btnCancel.Text = "Batalkan"; btnCancel.Size = new Size(100, 28);
            btnCancel.Location = new Point(0, 8);
            Style(btnCancel, Theme.BtnStop); btnCancel.Visible = false; btnCancel.Click += delegate { CancelRun(); };
            Button bFolder = new RBtn(); bFolder.Text = "Alat  \u25BE"; bFolder.Size = new Size(110, 28);
            bFolder.Location = new Point(0, 8);
            Style(bFolder, Theme.BtnDoctor);
            ContextMenuStrip toolsMenu = BuildToolsMenu();
            bFolder.Click += delegate { ShowToolsMenu(toolsMenu, bFolder); };
            Button bClear = new RBtn(); bClear.Text = "Bersihkan log"; bClear.Size = new Size(140, 28);
            bClear.Location = new Point(0, 8);
            Style(bClear, Theme.BtnDoctor); bClear.Click += delegate { ClearLog(); };
            bottom.Controls.Add(lblStatus); bottom.Controls.Add(btnCancel); bottom.Controls.Add(bFolder); bottom.Controls.Add(bClear);
            EventHandler place = delegate
            {
                bClear.Left = bottom.Width - bClear.Width - 16;
                bFolder.Left = bClear.Left - bFolder.Width - 10;
                btnCancel.Left = bFolder.Left - btnCancel.Width - 10;
            };
            bottom.Resize += place; place(null, EventArgs.Empty);
            t.Controls.Add(bottom, 0, 5);

            Shown += OnShown;
            FormClosing += OnClosing;
            FormClosed += delegate
            {
                try { if (tray != null) { tray.Visible = false; tray.Dispose(); } } catch { }
                UnregHotkey();
                SaveWindowPos();
            };
            WatchStopSignal();
            WatchShowSignal();

            timer = new System.Windows.Forms.Timer(); timer.Interval = 5000;
            timer.Tick += delegate
            {
                // Saat disembunyikan / diminimalkan cek tiap ~10 detik (tetap perlu untuk ikon tray dan notifikasi).
                bool hidden = !Visible || WindowState == FormWindowState.Minimized;
                if (hidden && (++hiddenTick % 2) != 0) return;
                Refresh2();
            };
            Resize += delegate
            {
                if (WindowState == FormWindowState.Minimized)
                {
                    AppInfo.TrimMemory();
                    if (cfg.MinimalKeTray && IsHandleCreated && Visible)
                        BeginInvoke((Action)delegate { if (WindowState == FormWindowState.Minimized) HideToTray(); });
                }
            };
            BuildTray();
            ApplySavedWindow();
        }

        static void Style(Button b, Color c)
        {
            b.FlatStyle = FlatStyle.Flat; b.FlatAppearance.BorderSize = 0;
            b.BackColor = c; b.ForeColor = Color.White; b.Cursor = Cursors.Hand;
            b.FlatAppearance.MouseOverBackColor = ControlPaint.Light(c, 0.15F);
        }

        static Button ActionBtn(string text, Color c)
        {
            Button b = new RBtn(); b.Text = text; b.Dock = DockStyle.Fill; b.Margin = new Padding(6);
            b.Font = new Font("Segoe UI Semibold", 11F); Style(b, c); return b;
        }

        void UI(Action a)
        {
            if (IsDisposed || !IsHandleCreated) return;
            try { if (InvokeRequired) BeginInvoke(a); else a(); } catch { }
        }

        void Log(string s)
        {
            if (s != null && s.StartsWith("@@UPD|", StringComparison.Ordinal)) { ParseUpd(s); return; }
            if (bootTimer != null && bootTimer.Enabled) FinishBoot();   // jangan biarkan ketikan boot bercampur dengan baris log nyata
            if (inRun && runTitle == "Doctor" && !string.IsNullOrEmpty(s) && !s.StartsWith("===") && !s.StartsWith("---")) doctorLines.Add(s);
            s = CleanLogLine(s);
            TrimLog();
            Color c = log.ForeColor;
            string u = s ?? "";
            if (u.StartsWith("===")) c = Theme.Accent;
            else if (u.StartsWith("---")) c = Theme.Muted;
            else if (u.IndexOf("GAGAL", StringComparison.OrdinalIgnoreCase) >= 0 || u.IndexOf(" ERROR", StringComparison.OrdinalIgnoreCase) >= 0
                || u.IndexOf(" ERR ", StringComparison.OrdinalIgnoreCase) >= 0) c = Theme.Red;
            else if (u.StartsWith("Tip:", StringComparison.OrdinalIgnoreCase)) c = Theme.Muted;
            else if (u.IndexOf(" WARN", StringComparison.OrdinalIgnoreCase) >= 0 || u.IndexOf("Dibatalkan", StringComparison.OrdinalIgnoreCase) >= 0
                || u.IndexOf("tidak bisa", StringComparison.OrdinalIgnoreCase) >= 0
                || u.IndexOf("berhenti sendiri", StringComparison.OrdinalIgnoreCase) >= 0) c = Theme.Amber;
            else if (u.IndexOf("Selesai", StringComparison.OrdinalIgnoreCase) >= 0 || u.IndexOf("sudah menjawab", StringComparison.OrdinalIgnoreCase) >= 0
                || u.IndexOf("naik", StringComparison.OrdinalIgnoreCase) >= 0 || u.IndexOf("hidup", StringComparison.OrdinalIgnoreCase) >= 0) c = Theme.Green;
            // Cap waktu otomatis untuk semua baris yang belum punya (keluaran Stop, "selesai", pesan launcher, dll).
            // Dilewati untuk baris kosong, judul "=== ... ===" (sudah memuat jam), dan baris yang sudah berawalan [HH:mm:ss].
            DateTime now = DateTime.Now;
            bool isStep = u.Length > 0 && !u.StartsWith("===") && !u.StartsWith("---");
            // Selama proses jalan: tulis lama langkah (selisih dari baris sebelumnya) bila >= 1 detik, mis. "(+4 dtk)".
            if (inRun && isStep)
            {
                int dt = (int)Math.Round((now - lastLine).TotalSeconds);
                if (dt >= 1) u += "  (+" + dt + " dtk)";
                lastLine = now;
            }
            if (u.Length > 0 && !u.StartsWith("===") && !Regex.IsMatch(u, @"^\[\d{2}:\d{2}:\d{2}\]"))
                u = "[" + now.ToString("HH:mm:ss") + "] " + u;
            LogEntry en = new LogEntry(); en.Text = u; en.Color = c; en.Problem = (c == Theme.Red || c == Theme.Amber);
            logEntries.Add(en);
            if (logEntries.Count > 4000) logEntries.RemoveRange(0, 1000);
            if (LogMatch(en)) { AppendLogEntry(en); LogToBottom(); }
            if (HasLogFilter()) UpdateLogCount();
        }

        // ------------------------------------------------------------ mulai / tutup
        void FadeIn()
        {
            try
            {
                System.Windows.Forms.Timer ft = new System.Windows.Forms.Timer(); ft.Interval = 15;
                ft.Tick += delegate
                {
                    double v = Opacity + 0.09;
                    if (v >= 1.0) { Opacity = 1.0; ft.Stop(); ft.Dispose(); } else Opacity = v;
                };
                ft.Start();
            }
            catch { Opacity = 1.0; }
        }

        void OnShown(object sender, EventArgs e)
        {
            if (Opacity < 1.0) FadeIn();
            if (cfg.Kompak) SetCompact(true);   // setelah penskalaan DPI selesai
            if (Theme.Cyber) StartBoot();
            History.Trim();
            History.Add("Launcher dibuka (v" + AppInfo.Version + ")");
            if (startTray && cfg.MinimalKeTray) DoHide(false);   // dibuka dari Windows Startup: langsung ke tray
            Startup.Set(cfg.MulaiDenganWindows);                 // sinkronkan entri Run (juga memperbarui jalur exe)

            try { Res.EnsureScripts(); }
            catch (Exception ex) { Log("[GAGAL] Tidak bisa menyiapkan skrip: " + ex.Message); }
            if (Res.MissingScripts().Length > 0)
                Log("Skrip berikut tidak tertanam di exe ini: " + string.Join(", ", Res.MissingScripts()) + ". Fitur yang memakainya (Cadangan) tidak bisa dijalankan; sisanya normal. Bangun ulang exe dengan berkas itu.");

            if (!Settings.IsProject(cfg.Proyek) && !startTray)
            {
                Log("Folder proyek belum diatur. Buka Pengaturan dan pilih folder yang berisi server.py.");
                OpenSettings();
            }
            LogToBottom();
            RotateLogs(false);
            Refresh2();
            timer.Start();
            CleanOldExe();
            if (cfg.CekUpdate && Settings.IsProject(cfg.Proyek)) DelayedBackgroundCheck();
            StartUpdTimer();
            StartAutoBackup();
            WatchStartSignals();
            string preset = startPreset ?? (cfg.AutoStart ? "penuh" : null);
            if (preset != null)
            {
                if (Settings.IsProject(cfg.Proyek)) StartPreset(preset);
                else if (startTray) WaitProjectThenStart(preset);
                else if (startPreset != null) StartPreset(preset);   // Ready() menjelaskan dan membuka Pengaturan
            }
        }

        bool AnyAlive() { return last.Wsl || last.Voice || last.Router || last.Hermes || last.Server || last.Overlay; }

        // Menutup launcher = mematikan semua layanan Iris dulu (kecuali dimatikan di Pengaturan atau Windows sedang shutdown).
        void OnClosing(object sender, FormClosingEventArgs e)
        {
            bool keluar = exitRequested; exitRequested = false;
            if (closeNow || e.CloseReason == CloseReason.WindowsShutDown) { timer.Stop(); return; }
            if (cfg.TutupKeTray && !keluar && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; HideToTray(); return; }
            bool perluStop = cfg.TutupMatikan && Settings.IsProject(cfg.Proyek) && (busy || AnyAlive());
            if (perluStop)
            {
                if (cfg.KonfirmasiStop)
                {
                    DialogResult q = MessageBox.Show(this,
                        "Menutup launcher akan ikut mematikan Overlay, server.py" + (cfg.StopSemua ? ", Hermes, 9Router, VOICEVOX, dan WSL" : "") + ".\r\n\r\n"
                        + "Tugas /agen yang sedang dikerjakan Hermes akan terputus.\r\n\r\n"
                        + "Ya = matikan semua lalu tutup\r\nTidak = tutup launcher saja (layanan tetap hidup)\r\nBatal = jangan tutup",
                        "Tutup Iris Launcher", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Warning);
                    if (q == DialogResult.Cancel) { e.Cancel = true; return; }
                    if (q == DialogResult.No) { timer.Stop(); return; }
                }
                e.Cancel = true;
                StopAndClose();
                return;
            }
            if (busy)
            {
                DialogResult r = MessageBox.Show(this, "Masih ada proses yang berjalan. Tutup launcher saja? (proses yang sudah jalan di belakang tidak ikut berhenti)",
                    "Iris Launcher", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
                if (r != DialogResult.Yes) { e.Cancel = true; return; }
            }
            timer.Stop();
        }

        void OpenSettings()
        {
            using (SettingsForm f = new SettingsForm(cfg))
            {
                if (f.ShowDialog(this) == DialogResult.OK && f.Result != null)
                {
                    Settings prev = cfg;
                    cfg = f.Result;
                    // Formulir pengaturan membuat objek baru; nilai yang tidak punya kotak centang di sana harus dibawa agar tidak kembali ke bawaan.
                    cfg.AutoCadangan = prev.AutoCadangan; cfg.Kompak = prev.Kompak; cfg.DiAtas = prev.DiAtas; cfg.Tema = prev.Tema;
                    cfg.WinX = prev.WinX; cfg.WinY = prev.WinY;
                    try { cfg.Save(); Log("Pengaturan disimpan."); }
                    catch (Exception ex) { Log("[GAGAL] Pengaturan tidak bisa disimpan: " + ex.Message); }
                    Startup.Set(cfg.MulaiDenganWindows);
                    ApplyHotkey();
                    Refresh2();
                }
            }
        }

        void OpenFolder()
        {
            try
            {
                if (Directory.Exists(cfg.Proyek)) Process.Start(AppInfo.WinDir("explorer.exe"), AppInfo.Quote(cfg.Proyek));
                else Log("Folder proyek belum diatur.");
            }
            catch (Exception ex) { Log("[GAGAL] " + ex.Message); }
        }

        // ------------------------------------------------------------ v1.1: tray, pintasan, notifikasi
        void ApplyHotkey()
        {
            UnregHotkey();
            if (cfg == null || !cfg.Hotkey || !IsHandleCreated) return;
            // Ctrl+Alt+I  (0x1 = Alt, 0x2 = Ctrl, 0x4000 = tanpa pengulangan)
            hotkeyOn = RegisterHotKey(Handle, HotkeyId, 0x4003, (uint)Keys.I);
            if (!hotkeyOn && log != null) Log("GAGAL memasang pintasan Ctrl+Alt+I (sudah dipakai program lain).");
        }

        void UnregHotkey()
        {
            if (hotkeyOn && IsHandleCreated) { try { UnregisterHotKey(Handle, HotkeyId); } catch { } }
            hotkeyOn = false;
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x0312 && m.WParam.ToInt32() == HotkeyId) { ToggleVisible(); return; }
            base.WndProc(ref m);
        }

        static ContextMenuStrip NewMenu()
        {
            ContextMenuStrip m = new ContextMenuStrip();
            m.Renderer = new DarkRenderer();
            m.BackColor = Theme.Panel; m.ForeColor = Theme.Text;
            m.Font = new Font("Segoe UI", 9.5F);
            m.ShowImageMargin = false;
            m.MinimumSize = new Size(250, 0);   // lebar menu tidak menciut kalau semua teksnya pendek
            return m;
        }

        static ToolStripMenuItem Item(string text, Action a)
        {
            ToolStripMenuItem i = new ToolStripMenuItem(text);
            i.ForeColor = Theme.Text;
            i.Padding = new Padding(2, 4, 2, 4);   // sedikit lebih lega (tinggi item naik sekitar 6 px)
            i.Click += delegate { a(); };
            return i;
        }

        static readonly int[] PresetChat = new int[] { 2, 4, 5 };
        static readonly int[] PresetHemat = new int[] { 1, 2, 4, 5 };

        void AddPresets(ToolStripItemCollection c)
        {
            c.Add(Item("Penuh (semua layanan)", delegate { DoStart(); }));
            c.Add(Item("Chat saja (9Router + server.py + overlay)", delegate { StartChain("Chat saja", PresetChat); }));
            c.Add(Item("Hemat RAM (tanpa Hermes)", delegate { StartChain("Hemat RAM", PresetHemat); }));
        }

        void BuildTray()
        {
            trayMenu = NewMenu();
            ToolStripMenuItem open = Item("Buka Iris Launcher", delegate { RestoreFromTray(); });
            open.Font = new Font(trayMenu.Font, FontStyle.Bold);
            trayMenu.Items.Add(open);
            trayMenu.Items.Add(new ToolStripSeparator());
            trayMenu.Items.Add(Item("\u25B6  Start semua", delegate { DoStart(); }));
            trayMenu.Items.Add(Item("\u25A0  Stop semua", delegate { RestoreFromTray(); DoStop(); }));

            ToolStripMenuItem pre = new ToolStripMenuItem("Preset");
            pre.ForeColor = Theme.Text;
            ToolStripDropDownMenu dd = (ToolStripDropDownMenu)pre.DropDown;
            dd.Renderer = new ToolStripProfessionalRenderer(new DarkColors());
            dd.BackColor = Theme.Panel; dd.ForeColor = Theme.Text; dd.ShowImageMargin = false;
            AddPresets(pre.DropDownItems);
            trayMenu.Items.Add(pre);

            trayMenu.Items.Add(Item("\u2695  Doctor", delegate { DoDoctor(); }));
            trayMenu.Items.Add(Item("Log layanan...", delegate { RestoreFromTray(); OpenLogViewer(); }));
            trayMenu.Items.Add(new ToolStripSeparator());
            trayMenu.Items.Add(Item("Keluar", delegate { exitRequested = true; RestoreFromTray(); Close(); }));

            tray = new NotifyIcon();
            tray.ContextMenuStrip = trayMenu;
            tray.BalloonTipClicked += delegate { JawabTawaranRam(); };
            tray.BalloonTipClosed += delegate { tawaranRam = false; };
            tray.Icon = TrayIcons.Get(0);
            tray.Text = "Iris Launcher";
            tray.MouseClick += delegate (object s, MouseEventArgs e) { if (e.Button == MouseButtons.Left) RestoreFromTray(); };
            tray.Visible = true;
        }

        void UpdateTray(int cnt)
        {
            if (tray == null) return;
            int level = cnt == 0 ? 0 : (cnt == 6 ? 2 : 1);
            if (level != trayLevel)
            {
                trayLevel = level;
                Icon ic = TrayIcons.Get(level);
                if (ic != null) tray.Icon = ic;
            }
            tray.Text = "Iris Launcher: " + cnt + " dari 6 hidup";   // batas 63 karakter
        }

        void Notify(string title, string text, ToolTipIcon icon)
        {
            if (tray == null) return;
            tawaranRam = false;   // balon baru menggantikan tawaran lama
            try { tray.ShowBalloonTip(6000, title, text, icon); } catch { }
        }

        void DoHide(bool hint)
        {
            Hide();
            if (hint && !trayHinted)
            {
                trayHinted = true;
                Notify("Iris Launcher", "Masih berjalan di tray. Klik ikonnya untuk membuka lagi.", ToolTipIcon.Info);
            }
        }

        void HideToTray() { DoHide(true); }

        [DllImport("user32.dll")]
        static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")]
        static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        void RestoreFromTray()
        {
            if (!Visible) Show();
            if (WindowState == FormWindowState.Minimized) ShowWindow(Handle, 9);   // SW_RESTORE
            bool top = TopMost;
            TopMost = true;      // trik agar lolos dari foreground lock Windows
            TopMost = top;
            Activate(); BringToFront();
            SetForegroundWindow(Handle);
            LogToBottom();
            Refresh2();
        }

        void ToggleVisible()
        {
            if (Visible && WindowState != FormWindowState.Minimized) DoHide(false);
            else RestoreFromTray();
        }

        // Peluncur kedua (klik ganda exe saat yang pertama tersembunyi di tray) cukup memunculkan yang pertama.
        void WatchShowSignal()
        {
            try
            {
                showEvt = new EventWaitHandle(false, EventResetMode.AutoReset, "IrisLauncher.Show");
                Thread th = new Thread(delegate ()
                {
                    while (true)
                    {
                        try { showEvt.WaitOne(); } catch { return; }
                        UI(delegate { RestoreFromTray(); });
                    }
                });
                th.IsBackground = true; th.Start();
            }
            catch { }
        }

        void StartPreset(string preset)
        {
            if (busy)
            {
                Log("Start \"" + preset + "\" diabaikan: masih ada proses yang berjalan.");
                Notify("Iris Launcher", "Masih ada proses yang berjalan; perintah start diabaikan.", ToolTipIcon.Warning);
                return;
            }
            if (preset == "chat") StartChain("Chat saja", PresetChat);
            else if (preset == "hemat") StartChain("Hemat RAM", PresetHemat);
            else DoStart();
        }

        // Peluncur kedua dengan --start meneruskan perintahnya ke jendela yang sudah terbuka.
        void WatchStartSignals()
        {
            foreach (string nama in Program.PresetNames)
            {
                string p = nama;
                try
                {
                    EventWaitHandle ev = new EventWaitHandle(false, EventResetMode.AutoReset, "IrisLauncher.Start." + p);
                    Thread th = new Thread(delegate ()
                    {
                        while (true)
                        {
                            try { ev.WaitOne(); } catch { return; }
                            UI(delegate { StartPreset(p); });
                        }
                    });
                    th.IsBackground = true; th.Start();
                }
                catch { }
            }
        }

        // Dipakai saat Windows baru menyala: drive proyek (mis. USB) bisa belum siap.
        void WaitProjectThenStart(string preset)
        {
            Log("Folder proyek belum terbaca (drive belum siap?). Menunggu sampai 90 detik...");
            int tries = 0;
            System.Windows.Forms.Timer w = new System.Windows.Forms.Timer();
            w.Interval = 3000;
            w.Tick += delegate
            {
                tries++;
                if (Settings.IsProject(cfg.Proyek))
                {
                    w.Stop(); w.Dispose();
                    Log("Folder proyek ditemukan.");
                    StartPreset(preset);
                }
                else if (tries >= 30)
                {
                    w.Stop(); w.Dispose();
                    Log("GAGAL: folder proyek tidak ditemukan. Start otomatis dibatalkan.");
                    Notify("Iris Launcher", "Folder proyek tidak ditemukan; Start otomatis dibatalkan.", ToolTipIcon.Warning);
                }
            };
            w.Start();
        }

        // Layanan yang tadinya hidup lalu mati sendiri (dua pemeriksaan berturut-turut, di luar proses yang kita jalankan sendiri).
        void CheckTransitions(Probe p)
        {
            bool[] on = new bool[] { p.Wsl, p.Voice, p.Router, p.Hermes, p.Server, p.Overlay };
            bool quiet = !seeded || busy || (DateTime.Now - lastRunEnd).TotalSeconds < 25;
            seeded = true;
            List<int> turun = new List<int>();
            for (int i = 0; i < 5; i++)   // overlay (5) tidak dipantau: bisa ditutup sengaja lewat menunya
            {
                if (on[i]) { stable[i] = true; offCount[i] = 0; continue; }
                if (quiet) { stable[i] = false; offCount[i] = 0; continue; }
                if (!stable[i]) continue;
                offCount[i]++;
                if (offCount[i] >= 2) { stable[i] = false; turun.Add(i); }
            }
            if (turun.Count == 0) return;

            List<string> names = new List<string>();
            foreach (int i in turun)
            {
                if ((i == 2 || i == 3) && turun.Contains(0)) continue;   // ikut mati bersama WSL
                names.Add(ChipName[i]);
            }
            string msg = string.Join(", ", names.ToArray()) + " berhenti sendiri.";

            List<int> pulih = new List<int>();
            if (cfg.AutoPulih && Settings.IsProject(cfg.Proyek))
            {
                foreach (int i in turun)
                {
                    if (i == 0) continue;                       // WSL yang mati tidak dibangunkan otomatis
                    if ((i == 2 || i == 3) && !p.Wsl) continue; // 9Router dan Hermes butuh WSL hidup
                    if ((DateTime.Now - lastRecover[i]).TotalMinutes < 10) continue;
                    lastRecover[i] = DateTime.Now;
                    pulih.Add(i);
                }
            }
            if (pulih.Count > 0) msg += " Mencoba menyalakan ulang otomatis.";
            Log(msg);
            History.Add(msg);
            if (cfg.Notifikasi) Notify("Iris Launcher", msg, ToolTipIcon.Warning);
            if (pulih.Count > 0) StartChain("Pulih otomatis", pulih.ToArray());
        }

        // ------------------------------------------------------------ v1.4: mode ringkas, selalu di atas, ingat posisi jendela
        void ApplySavedWindow()
        {
            try
            {
                if (!startTray && cfg.WinX != int.MinValue && cfg.WinY != int.MinValue)
                {
                    // Pakai posisi lama hanya kalau bagian judulnya masih terlihat di salah satu layar (monitor bisa saja sudah dicabut).
                    Rectangle want = new Rectangle(cfg.WinX, cfg.WinY, Math.Max(200, Width), 80);
                    foreach (Screen sc in Screen.AllScreens)
                    {
                        if (sc.WorkingArea.IntersectsWith(want))
                        {
                            StartPosition = FormStartPosition.Manual;
                            Location = new Point(cfg.WinX, cfg.WinY);
                            break;
                        }
                    }
                }
                TopMost = cfg.DiAtas;
            }
            catch { }
        }

        void SaveWindowPos()
        {
            try
            {
                if (WindowState != FormWindowState.Normal) return;
                cfg.WinX = Left; cfg.WinY = Top;
                cfg.Save();
            }
            catch { }
        }

        void SetTema(string nama)
        {
            if (Array.IndexOf(Theme.Names, nama) < 0 || cfg.Tema == nama) return;
            cfg.Tema = nama;
            try { cfg.Save(); } catch { }
            Log("Tema warna: " + nama + ". Berlaku setelah launcher ditutup dan dibuka lagi (warna dibaca saat program mulai).");
        }

        void SetTopMost(bool on)
        {
            TopMost = on; cfg.DiAtas = on;
            try { cfg.Save(); } catch { }
            Log(on ? "Jendela selalu di atas: nyala." : "Jendela selalu di atas: mati.");
        }

        // Mode ringkas: sembunyikan log, sisakan header + status + tombol. Tinggi jendela dikunci selama mode ini.
        void SetCompact(bool on)
        {
            if (mainTable == null || logTitleCtl == null || compact == on) return;
            compact = on;
            mainTable.SuspendLayout();
            try
            {
                if (on)
                {
                    fullClient = ClientSize;
                    logTitleCtl.Visible = false; logWrapCtl.Visible = false;
                    mainTable.RowStyles[3] = new RowStyle(SizeType.Absolute, 0F);
                    mainTable.RowStyles[4] = new RowStyle(SizeType.Absolute, 0F);
                    MinimumSize = new Size(720, 0);
                    ClientSize = new Size(ClientSize.Width, 100 + StatusH + 76 + 44);
                    MinimumSize = new Size(720, Height);
                    MaximumSize = new Size(0, Height);
                }
                else
                {
                    MaximumSize = Size.Empty;
                    MinimumSize = new Size(720, MinH);
                    logTitleCtl.Visible = true; logWrapCtl.Visible = true;
                    mainTable.RowStyles[3] = new RowStyle(SizeType.Absolute, 28F);
                    mainTable.RowStyles[4] = new RowStyle(SizeType.Percent, 100F);
                    ClientSize = new Size(ClientSize.Width, Math.Max(fullClient.Height, Theme.Cyber ? 600 : 500));
                }
            }
            finally { mainTable.ResumeLayout(true); }
            cfg.Kompak = on;
            try { cfg.Save(); } catch { }
            if (!on) LogToBottom();
        }

        // ------------------------------------------------------------ v1.4: uptime, latensi, menu klik-kanan, filter log, laporan status
        bool[] OnArr() { return new bool[] { last.Wsl, last.Voice, last.Router, last.Hermes, last.Server, last.Overlay }; }

        int LatMs(int i)
        {
            switch (i)
            {
                case 1: return last.VoiceMs;
                case 2: return last.RouterMs;
                case 3: return last.HermesMs;
                case 4: return last.ServerMs;
            }
            return -1;
        }

        // Ringkas untuk caption chip (" 14m", " 2j14m", " 3h2j"); kosong bila belum semenit.
        static string UpShort(TimeSpan t)
        {
            if (t.TotalMinutes < 1) return "";
            if (t.TotalHours < 1) return " " + (int)t.TotalMinutes + "m";
            if (t.TotalDays < 1) return " " + (int)t.TotalHours + "j" + t.Minutes + "m";
            return " " + (int)t.TotalDays + "h" + t.Hours + "j";
        }

        static string UpLong(TimeSpan t)
        {
            if (t.TotalMinutes < 1) return "kurang dari semenit";
            if (t.TotalHours < 1) return (int)t.TotalMinutes + " menit";
            if (t.TotalDays < 1) return (int)t.TotalHours + " jam " + t.Minutes + " menit";
            return (int)t.TotalDays + " hari " + t.Hours + " jam";
        }

        string ChipTipText(int i)
        {
            string t = chipTips[i];
            bool[] on = OnArr();
            if (on[i])
            {
                string extra = "Hidup";
                if (since[i] != DateTime.MinValue)
                    extra += ", dipantau sejak " + since[i].ToString("HH:mm") + " (" + UpLong(DateTime.Now - since[i]) + ")";
                int ms = LatMs(i);
                if (ms >= 0) extra += "\r\nRespons: " + ms + " ms";
                t += "\r\n" + extra;
            }
            return t + "\r\nKlik: nyalakan / matikan.  Klik kanan: menu (restart, buka di browser).";
        }

        void RefreshChipTips()
        {
            for (int i = 0; i < 6; i++)
            {
                string t = ChipTipText(i);
                if (t == tipCache[i]) continue;
                tipCache[i] = t;
                tip.SetToolTip(chips[i], t);
            }
        }

        static string ServiceUrl(int i)
        {
            switch (i)
            {
                case 1: return "http://127.0.0.1:50021/docs";
                case 2: return "http://127.0.0.1:20128/";
                case 3: return "http://127.0.0.1:8642/health";
                case 4: return "http://127.0.0.1:8765/ping";
            }
            return null;
        }

        void ShowChipMenu(int i)
        {
            bool[] on = OnArr();
            bool nyala = on[i];
            ContextMenuStrip m = NewMenu();
            ToolStripMenuItem hd = new ToolStripMenuItem(ChipName[i] + (nyala ? "  -  hidup" : "  -  mati"));
            hd.Enabled = false; hd.Padding = new Padding(2, 4, 2, 4);
            m.Items.Add(hd);
            m.Items.Add(new ToolStripSeparator());

            ToolStripMenuItem tgl = Item(nyala ? "Matikan" : "Nyalakan", delegate { Toggle(i); });
            tgl.Enabled = !busy || updKeys != null;
            ToolStripMenuItem rst = Item("Nyalakan ulang (restart)", delegate { RestartService(i); });
            rst.Enabled = nyala && !busy;
            string url = ServiceUrl(i);
            ToolStripMenuItem web = Item("Buka di browser", delegate { OpenServiceUrl(i); });
            web.Enabled = nyala && url != null;
            if (url != null) web.ToolTipText = url;
            m.ShowItemToolTips = true;
            m.Items.Add(tgl); m.Items.Add(rst); m.Items.Add(web);
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(Item("Salin laporan status", delegate { CopyStatusReport(); }));
            m.Closed += delegate { try { BeginInvoke((Action)delegate { m.Dispose(); }); } catch { } };
            m.Show(Cursor.Position);
        }

        void OpenServiceUrl(int i)
        {
            string url = ServiceUrl(i);
            if (url == null) return;
            try { Process.Start(url); }
            catch (Exception ex) { Log("GAGAL membuka " + url + ": " + ex.Message); }
        }

        // Matikan lalu nyalakan lagi satu layanan (memakai iris-service.ps1 yang sama dengan klik chip).
        void RestartService(int i)
        {
            if (busy) return;
            if (i >= 4 && !Ready()) return;
            if (cfg.KonfirmasiStop && (i == 0 || i == 3))
            {
                string msg = i == 0
                    ? "WSL akan dimatikan lalu dinyalakan lagi. 9Router dan Hermes ikut mati karena berjalan di dalam WSL, dan tidak otomatis dinyalakan kembali.\r\n\r\nTugas /agen yang sedang jalan akan terputus. Lanjutkan?"
                    : "Hermes akan dimatikan lalu dinyalakan lagi (WSL, 9Router, dan VOICEVOX tidak disentuh).\r\n\r\nTugas /agen yang sedang jalan akan terputus. Lanjutkan?";
                if (MessageBox.Show(this, msg, "Restart " + ChipName[i], MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            }
            Log("Restart " + ChipName[i] + "...");
            RunService(i, false, delegate (int code)
            {
                if (code != 0) { Log("Restart " + ChipName[i] + " dihentikan: gagal mematikan layanan."); return; }
                // BeginInvoke: Run() baru boleh dipanggil setelah SetBusy(false) selesai (sama seperti ChainStep)
                try { BeginInvoke((Action)delegate { RunService(i, true, null); }); } catch { }
            });
        }

        void CopyStatusReport()
        {
            bool[] on = OnArr();
            StringBuilder sb = new StringBuilder();
            sb.AppendLine("Iris Launcher " + AppInfo.Version + " - laporan status " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
            sb.AppendLine("Windows: " + Environment.OSVersion.VersionString + (Environment.Is64BitOperatingSystem ? " (64-bit)" : ""));
            sb.AppendLine("Proyek: " + (string.IsNullOrEmpty(cfg.Proyek) ? "(belum diatur)" : cfg.Proyek) + "   Distro: " + cfg.Distro);
            sb.AppendLine("Pengaturan: stop-semua=" + cfg.StopSemua + ", auto-pulih=" + cfg.AutoPulih + ", VOICEVOX-GPU=" + cfg.VoiceGpu + ", tunggu=" + cfg.TungguDetik + " dtk");
            sb.AppendLine("Layanan:");
            for (int i = 0; i < 6; i++)
            {
                string line = "  " + ChipName[i].PadRight(10) + (on[i] ? "hidup" : "mati");
                if (on[i] && since[i] != DateTime.MinValue) line += "  (dipantau " + UpLong(DateTime.Now - since[i]) + ")";
                if (on[i] && LatMs(i) >= 0) line += "  " + LatMs(i) + " ms";
                sb.AppendLine(line);
            }
            if (last.WslMB > 0) sb.AppendLine("Memori WSL: " + FmtMB(last.WslMB));
            if (last.OverlayMB > 0) sb.AppendLine("Memori Overlay: " + FmtMB(last.OverlayMB));
            if (spark != null) sb.AppendLine(spark.Summary());
            sb.AppendLine("Update tersedia: " + updCount);
            string t = Mask(Mask(sb.ToString(), cfg.Proyek, "<PROYEK>"), HomeDir(), "<HOME>");
            try
            {
                Clipboard.SetText(t);
                Log("Laporan status disalin (jalur proyek dan profil Windows disamarkan).");
            }
            catch (Exception ex) { Log("GAGAL menyalin: " + ex.Message); }
        }

        // ---- bilah di baris judul log: grafik RAM, tombol Masalah, kotak cari
        void BuildLogBar(Label host)
        {
            spark = new Sparkline(); spark.Size = new Size(84, 18);
            Label ramTag = new Label(); ramTag.Text = "RAM"; ramTag.AutoSize = false; ramTag.Size = new Size(42, 18);
            ramTag.TextAlign = ContentAlignment.MiddleRight; ramTag.ForeColor = Theme.Muted;
            ramTag.Font = new Font("Segoe UI", 8.25F); ramTag.BackColor = Theme.Bg;
            tip.SetToolTip(spark, "Riwayat RAM sistem akan muncul setelah beberapa pengecekan.");

            btnProblems = new RBtn(); btnProblems.Text = "Masalah"; btnProblems.Size = new Size(90, 24);
            btnProblems.Font = new Font("Segoe UI", 8.5F);
            Style(btnProblems, Theme.BtnDoctor);
            btnProblems.Click += delegate
            {
                logOnlyProblems = !logOnlyProblems;
                Style(btnProblems, logOnlyProblems ? Theme.BtnStop : Theme.BtnDoctor);
                ApplyLogFilter();
            };
            tip.SetToolTip(btnProblems, "Tampilkan hanya baris peringatan dan galat (merah / kuning).");

            Panel fbox = new Panel(); fbox.Size = new Size(170, 24); fbox.BackColor = Theme.Border; fbox.Padding = new Padding(1);
            Panel finner = new Panel(); finner.Dock = DockStyle.Fill; finner.BackColor = LogBg; finner.Padding = new Padding(7, 3, 5, 0);
            txtFilter = new TextBox(); txtFilter.BorderStyle = BorderStyle.None; txtFilter.Dock = DockStyle.Fill;
            txtFilter.BackColor = LogBg; txtFilter.ForeColor = Theme.Text; txtFilter.Font = new Font("Segoe UI", 9F);
            finner.Controls.Add(txtFilter); fbox.Controls.Add(finner);
            tip.SetToolTip(txtFilter, "Cari di log (Ctrl+F). Esc untuk mengosongkan.");
            txtFilter.HandleCreated += delegate { try { SendMessage(txtFilter.Handle, 0x1501, (IntPtr)1, "Cari log..."); } catch { } };   // teks petunjuk (EM_SETCUEBANNER)
            filterTimer = new System.Windows.Forms.Timer(); filterTimer.Interval = 220;
            filterTimer.Tick += delegate { filterTimer.Stop(); ApplyLogFilter(); };
            txtFilter.TextChanged += delegate { filterTimer.Stop(); filterTimer.Start(); };
            txtFilter.KeyDown += delegate (object o, KeyEventArgs ke)
            {
                if (ke.KeyCode == Keys.Escape) { ke.SuppressKeyPress = true; ke.Handled = true; txtFilter.Text = ""; }
            };

            lblLogCount = new Label(); lblLogCount.AutoSize = false; lblLogCount.Size = new Size(84, 18);
            lblLogCount.TextAlign = ContentAlignment.MiddleRight; lblLogCount.ForeColor = Theme.Muted;
            lblLogCount.Font = new Font("Segoe UI", 8.25F); lblLogCount.BackColor = Theme.Bg;

            host.Controls.Add(spark); host.Controls.Add(ramTag); host.Controls.Add(btnProblems);
            host.Controls.Add(fbox); host.Controls.Add(lblLogCount);
            EventHandler lay = delegate
            {
                int x = host.Width - 16;
                spark.Location = new Point(x - spark.Width, 5); x = spark.Left - 2;
                ramTag.Location = new Point(x - ramTag.Width, 5); x = ramTag.Left - 14;
                btnProblems.Location = new Point(x - btnProblems.Width, 2); x = btnProblems.Left - 6;
                fbox.Location = new Point(x - fbox.Width, 2); x = fbox.Left - 6;
                lblLogCount.Location = new Point(x - lblLogCount.Width, 5);
            };
            host.Resize += lay; lay(null, EventArgs.Empty);
        }

        bool HasLogFilter() { return logOnlyProblems || logFilter.Length > 0; }

        bool LogMatch(LogEntry en)
        {
            if (logOnlyProblems && !en.Problem) return false;
            if (logFilter.Length > 0 && en.Text.IndexOf(logFilter, StringComparison.OrdinalIgnoreCase) < 0) return false;
            return true;
        }

        static readonly Regex LogHead = new Regex(@"^(\[\d{2}:\d{2}:\d{2}\])(\s+)(INFO|WARN|ERROR|ERR)?", RegexOptions.Compiled);

        void AppendPart(string t, Color c)
        {
            if (string.IsNullOrEmpty(t)) return;
            log.SelectionStart = log.TextLength; log.SelectionLength = 0;
            log.SelectionColor = c;
            log.AppendText(t);
        }

        // v1.4: stempel waktu diredupkan dan label INFO / WARN / ERROR diberi warna sendiri; isi pesan tetap berwarna menurut barisnya.
        void AppendLogEntry(LogEntry en)
        {
            int pos = 0;
            Match m = LogHead.Match(en.Text);
            if (m.Success)
            {
                AppendPart(m.Groups[1].Value, Theme.Dim);
                AppendPart(m.Groups[2].Value, Theme.Dim);
                if (m.Groups[3].Success)
                {
                    string lv = m.Groups[3].Value;
                    AppendPart(lv, lv == "WARN" ? Theme.Amber : (lv == "INFO" ? Theme.Accent : Theme.Red));
                }
                pos = m.Length;
            }
            AppendPart(en.Text.Substring(pos) + "\r\n", en.Color);
            log.SelectionColor = log.ForeColor;
        }

        void UpdateLogCount()
        {
            if (lblLogCount == null) return;
            if (!HasLogFilter()) { lblLogCount.Text = ""; return; }
            int n = 0;
            foreach (LogEntry en in logEntries) if (LogMatch(en)) n++;
            lblLogCount.Text = n + " / " + logEntries.Count;
        }

        // Tulis ulang kotak log dari daftar entri sesuai filter (paling banyak 2000 baris cocok yang terakhir).
        void ApplyLogFilter()
        {
            logFilter = txtFilter == null ? "" : txtFilter.Text.Trim();
            bool redraw = log.IsHandleCreated;
            try
            {
                if (redraw) SendMessage(log.Handle, WM_SETREDRAW, IntPtr.Zero, IntPtr.Zero);
                log.Clear();
                List<LogEntry> hit = new List<LogEntry>();
                foreach (LogEntry en in logEntries) if (LogMatch(en)) hit.Add(en);
                for (int k = Math.Max(0, hit.Count - 2000); k < hit.Count; k++) AppendLogEntry(hit[k]);
            }
            finally
            {
                if (redraw) { SendMessage(log.Handle, WM_SETREDRAW, (IntPtr)1, IntPtr.Zero); log.Invalidate(); }
            }
            LogToBottom();
            UpdateLogCount();
        }

        void ClearLog()
        {
            log.Clear(); logEntries.Clear(); UpdateLogCount();
        }

        void SaveLogFile()
        {
            try
            {
                using (SaveFileDialog d = new SaveFileDialog())
                {
                    d.Title = "Simpan log aktivitas";
                    d.Filter = "Teks (*.txt)|*.txt|Semua berkas (*.*)|*.*";
                    d.FileName = "iris-launcher-log-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + ".txt";
                    if (d.ShowDialog(this) != DialogResult.OK) return;
                    StringBuilder sb = new StringBuilder();
                    foreach (LogEntry en in logEntries) sb.AppendLine(en.Text);
                    string t = Mask(Mask(sb.ToString(), cfg.Proyek, "<PROYEK>"), HomeDir(), "<HOME>");
                    File.WriteAllText(d.FileName, t, new UTF8Encoding(true));
                    Log("Log disimpan ke " + d.FileName + " (seluruh log sesi ini; jalur proyek dan profil Windows disamarkan).");
                }
            }
            catch (Exception ex) { Log("GAGAL menyimpan log: " + ex.Message); }
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (keyData == Keys.F5) { Refresh2(); return true; }
            if (keyData == (Keys.Control | Keys.F)) { if (txtFilter != null) { txtFilter.Focus(); txtFilter.SelectAll(); } return true; }
            if (keyData == (Keys.Control | Keys.L)) { ClearLog(); return true; }
            if (keyData == (Keys.Control | Keys.M)) { SetCompact(!compact); return true; }
            if (keyData == (Keys.Control | Keys.Oemcomma)) { OpenSettings(); return true; }
            return base.ProcessCmdKey(ref msg, keyData);
        }

        // ------------------------------------------------------------ v1.1: RAM di header
        static string FmtMB(long mb)
        {
            return mb >= 1024 ? (mb / 1024.0).ToString("0.0") + " GB" : mb + " MB";
        }

        void UpdateRam(Probe p)
        {
            if (lblRam == null) return;
            List<string> parts = new List<string>();
            if (p.Wsl && p.WslMB > 0) parts.Add("WSL " + FmtMB(p.WslMB));
            if (p.Overlay && p.OverlayMB > 0) parts.Add("Overlay " + FmtMB(p.OverlayMB));
            if (p.RamPct >= 0) parts.Add("RAM sistem " + p.RamPct + "%");
            lblRam.Text = string.Join("   \u2022   ", parts.ToArray());
        }

        // Hanya menawarkan: Hermes tidak pernah dimatikan tanpa persetujuan.
        void CekHematRam(Probe p)
        {
            if (!cfg.HematRam || !p.Hermes || p.RamPct < 90) { ramTinggiSejak = DateTime.MinValue; return; }
            DateTime kini = DateTime.Now;
            if (ramTinggiSejak == DateTime.MinValue) { ramTinggiSejak = kini; return; }
            if (busy || (kini - ramTinggiSejak).TotalMinutes < 3 || kini < ramTawarLagi) return;
            ramTawarLagi = kini.AddMinutes(30);
            string msg = "RAM sistem " + p.RamPct + "%. Klik di sini untuk mematikan Hermes.";
            Log(msg.Replace("Klik di sini untuk mematikan Hermes.", "Hermes bisa dimatikan lewat chip-nya."));
            Notify("Iris Launcher", msg, ToolTipIcon.Warning);
            tawaranRam = true;
        }

        void JawabTawaranRam()
        {
            if (!tawaranRam) return;
            tawaranRam = false;
            RestoreFromTray();
            if (busy || !last.Hermes || !Ready()) return;
            if (MessageBox.Show(this, "Matikan Hermes untuk melegakan RAM?\r\n\r\nTugas /agen yang sedang dikerjakan akan terputus.",
                    "Hemat RAM", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
            if (!busy) RunService(3, false, null);
        }

        static long ProcMB(string name)
        {
            long total = 0;
            try
            {
                Process[] ps = Process.GetProcessesByName(name);
                foreach (Process x in ps)
                {
                    try { total += x.WorkingSet64; } catch { }
                    x.Dispose();
                }
            }
            catch { }
            return total / (1024 * 1024);
        }

        static long OverlayMB(string proyek)
        {
            long total = 0;
            try
            {
                string prefix = (proyek ?? "").TrimEnd('\\', '/') + "\\";
                Process[] ps = Process.GetProcessesByName("electron");
                foreach (Process x in ps)
                {
                    try
                    {
                        if (x.MainModule.FileName.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) total += x.WorkingSet64;
                    }
                    catch { }
                    x.Dispose();
                }
            }
            catch { }
            return total / (1024 * 1024);
        }

        // ------------------------------------------------------------ v1.1: alat (menu "Alat")
        static string HomeDir() { return Environment.GetFolderPath(Environment.SpecialFolder.UserProfile); }
        static string HomeEnv() { return Path.Combine(HomeDir(), ".env"); }
        static string WslConfig() { return Path.Combine(HomeDir(), ".wslconfig"); }
        string ProjEnv() { return string.IsNullOrEmpty(cfg.Proyek) ? "" : Path.Combine(cfg.Proyek, ".env"); }

        void OpenText(string path)
        {
            if (string.IsNullOrEmpty(path) || !File.Exists(path)) { Log("Berkas tidak ditemukan: " + path); return; }
            try
            {
                Process.Start(AppInfo.Sys32("notepad.exe"), "\"" + path + "\"");
                if (path.EndsWith(".env", StringComparison.OrdinalIgnoreCase)) Log("Membuka .env di Notepad (berisi kunci rahasia; jangan dibagikan).");
            }
            catch (Exception ex) { Log("GAGAL: " + ex.Message); }
        }

        // Folder Downloads Windows (bisa dipindah pengguna; dibaca dari registri, cadangan: profil\Downloads).
        static string DownloadsDir()
        {
            try
            {
                object v = Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders",
                    "{374DE290-123F-4565-9164-39C4925E467B}", null);
                string p = v as string;
                if (!string.IsNullOrEmpty(p))
                {
                    p = Environment.ExpandEnvironmentVariables(p);
                    if (Directory.Exists(p)) return p;
                }
            }
            catch { }
            return Path.Combine(HomeDir(), "Downloads");
        }

        void OpenDownloads()
        {
            try
            {
                string d = DownloadsDir();
                if (Directory.Exists(d)) Process.Start(AppInfo.WinDir("explorer.exe"), AppInfo.Quote(d));
                else Log("Folder Downloads tidak ditemukan: " + d);
            }
            catch (Exception ex) { Log("[GAGAL] " + ex.Message); }
        }

        // config.yaml Hermes ada di WSL (~/.hermes/config.yaml). Lokasi dicari lewat "printenv HOME" (tanpa shell, jadi
        // tidak bergantung pada tanda kutip), lalu dibuka lewat \\wsl.localhost\<distro>\... di Notepad. Berjalan di
        // thread lain; kalau WSL sedang mati, perintah ini menyalakannya.
        void OpenHermesConfig()
        {
            string distro = cfg.Distro;
            if (string.IsNullOrEmpty(distro) || !Regex.IsMatch(distro, @"^[A-Za-z0-9._-]+$")) { Log("Nama distro WSL tidak valid: " + distro); return; }
            Log("Mencari config.yaml Hermes lewat WSL (" + distro + ") ...");
            ThreadPool.QueueUserWorkItem(delegate
            {
                string home = null, err = null;
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = AppInfo.Sys32("wsl.exe");
                    psi.Arguments = "-d " + distro + " -- printenv HOME";
                    psi.UseShellExecute = false; psi.CreateNoWindow = true;
                    psi.RedirectStandardOutput = true; psi.RedirectStandardError = true;
                    psi.StandardOutputEncoding = Encoding.UTF8;
                    using (Process p = Process.Start(psi))
                    {
                        if (!p.WaitForExit(25000)) { try { p.Kill(); } catch { } err = "WSL tidak menjawab dalam 25 detik"; }
                        else if (p.ExitCode != 0) err = "WSL gagal (kode " + p.ExitCode + "); cek nama distro di Pengaturan";
                        else home = (p.StandardOutput.ReadToEnd() ?? "").Trim();
                    }
                }
                catch (Exception ex) { err = ex.Message; }
                if (err == null && (string.IsNullOrEmpty(home) || home.IndexOf('\0') >= 0 || !Regex.IsMatch(home, @"^/[A-Za-z0-9._/@+-]+$")))
                    err = "lokasi home di WSL tidak terbaca";
                string found = null;
                if (err == null)
                {
                    string rel = home.Replace('/', '\\') + "\\.hermes\\config.yaml";
                    string[] roots = new string[] { @"\\wsl.localhost\" + distro, @"\\wsl$\" + distro };
                    foreach (string r in roots) { try { if (File.Exists(r + rel)) { found = r + rel; break; } } catch { } }
                    if (found == null) err = "config.yaml tidak ada di " + home + "/.hermes (Hermes belum dipasang?)";
                }
                string fFound = found, fErr = err;
                try
                {
                    BeginInvoke((Action)delegate
                    {
                        if (fFound == null) { Log("GAGAL membuka config.yaml Hermes: " + fErr); return; }
                        OpenText(fFound);
                        Log("config.yaml Hermes dibuka di Notepad. Buat cadangan dulu (mis. config.yaml.bak-tanggal) dan restart Hermes setelah menyimpan.");
                    });
                }
                catch { /* jendela sudah ditutup */ }
            });
        }

        static void Avail(ToolStripMenuItem it, bool ok, string okText, string offText, string tip)
        {
            it.Enabled = ok;
            it.Text = ok ? okText : offText;
            it.ToolTipText = tip ?? "";
        }

        Action toolsRefresh;   // memperbarui teks dan status item menu Alat; dipanggil sebelum menu dihitung lebarnya dan saat dibuka

        // Menu dibuka rata kiri dengan tombol; kalau lebarnya membuat menu keluar dari jendela peluncur, dibuka rata kanan
        // (tepi kanan menu sejajar tepi kanan tombol). Lebar dihitung sesudah teks item diperbarui.
        void ShowToolsMenu(ContextMenuStrip menu, Control anchor)
        {
            Point origin = new Point(0, -2);
            ToolStripDropDownDirection dir = ToolStripDropDownDirection.AboveRight;
            try
            {
                if (toolsRefresh != null) toolsRefresh();
                int w = Math.Max(menu.GetPreferredSize(Size.Empty).Width, menu.MinimumSize.Width);
                Point sp = anchor.PointToScreen(Point.Empty);
                if (sp.X + w > Bounds.Right - 8) { dir = ToolStripDropDownDirection.AboveLeft; origin = new Point(anchor.Width, -2); }
            }
            catch { /* pakai posisi bawaan */ }
            menu.Show(anchor, origin, dir);
        }

        ContextMenuStrip BuildToolsMenu()
        {
            ContextMenuStrip m = NewMenu();
            m.ShowItemToolTips = true;
            ToolStripMenuItem proj = Item("Buka folder proyek", delegate { OpenFolder(); });
            ToolStripMenuItem dl = Item("Buka folder Downloads", delegate { OpenDownloads(); });
            ToolStripMenuItem envHome = Item("Buka .env (profil pengguna)", delegate { OpenText(HomeEnv()); });
            ToolStripMenuItem envProj = Item("Buka .env (folder proyek)", delegate { OpenText(ProjEnv()); });
            ToolStripMenuItem wslc = Item("Buka .wslconfig", delegate { OpenText(WslConfig()); });
            ToolStripMenuItem hcfg = Item("Buka config.yaml Hermes (WSL)", delegate { OpenHermesConfig(); });
            hcfg.ToolTipText = "Membuka ~/.hermes/config.yaml di Notepad lewat WSL. Menyalakan WSL bila sedang mati.";
            ToolStripMenuItem pipRb = Item("Pulihkan paket Python (sebelum update)", delegate { RunPipRollback(); });
            ToolStripMenuItem ovRb = Item("Pulihkan paket overlay (sebelum update)", delegate { RunOverlayRollback(); });
            ToolStripMenuItem bkNow = Item("Cadangkan proyek sekarang", delegate { RunBackup(); });
            ToolStripMenuItem bkRest = Item("Pulihkan cadangan proyek (terbaru)", delegate { RunBackupRestore(); });
            m.Items.Add(proj); m.Items.Add(dl);
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(envHome); m.Items.Add(envProj); m.Items.Add(wslc); m.Items.Add(hcfg);
            m.Items.Add(new ToolStripSeparator());
            ToolStripMenuItem miCompact = Item("Mode ringkas (Ctrl+M)", delegate { SetCompact(!compact); });
            ToolStripMenuItem miTop = Item("Selalu di atas jendela lain", delegate { SetTopMost(!cfg.DiAtas); });
            miCompact.ToolTipText = "Sembunyikan log supaya jendela jadi pendek. Klik ganda pada header juga bisa.";
            m.Items.Add(miCompact); m.Items.Add(miTop);
            ToolStripMenuItem miTema = new ToolStripMenuItem("Tema warna");
            miTema.ForeColor = Theme.Text; miTema.Padding = new Padding(2, 4, 2, 4);
            ToolStripDropDownMenu temaDd = (ToolStripDropDownMenu)miTema.DropDown;
            temaDd.Renderer = new DarkRenderer(); temaDd.BackColor = Theme.Panel; temaDd.ForeColor = Theme.Text; temaDd.ShowImageMargin = false;
            string[] temaNama = new string[] { "Ungu (bawaan)", "Biru", "Mawar", "Hijau", "Cyberpunk (neon)" };
            ToolStripMenuItem[] temaItem = new ToolStripMenuItem[Theme.Names.Length];
            for (int ti = 0; ti < Theme.Names.Length; ti++)
            {
                string tkey = Theme.Names[ti];
                temaItem[ti] = Item(temaNama[ti], delegate { SetTema(tkey); });
                temaDd.Items.Add(temaItem[ti]);
            }
            m.Items.Add(miTema);
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(Item("Log layanan...", delegate { OpenLogViewer(); }));
            m.Items.Add(Item("Riwayat kejadian...", delegate { OpenHistory(); }));
            m.Items.Add(Item("Lihat laporan Doctor...", delegate { OpenDoctorReport(); }));
            m.Items.Add(Item("Salin laporan Doctor", delegate { CopyDoctor(); }));
            m.Items.Add(Item("Salin laporan status", delegate { CopyStatusReport(); }));
            m.Items.Add(Item("Ekspor laporan masalah (zip)...", delegate { EksporLaporan(); }));
            m.Items.Add(Item("Simpan log aktivitas...", delegate { SaveLogFile(); }));
            m.Items.Add(Item("Rapikan log lama sekarang", delegate { RotateLogs(true); }));
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(pipRb); m.Items.Add(ovRb);
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(bkNow); m.Items.Add(bkRest);
            toolsRefresh = delegate
            {
                miCompact.Text = (compact ? "\u2713  " : "      ") + "Mode ringkas (Ctrl+M)";
                miTop.Text = (cfg != null && cfg.DiAtas ? "\u2713  " : "      ") + "Selalu di atas jendela lain";
                for (int tj = 0; tj < Theme.Names.Length; tj++)
                    temaItem[tj].Text = (Theme.Names[tj] == (cfg == null ? "ungu" : cfg.Tema) ? "\u2713  " : "      ") + temaNama[tj];
                string pd = cfg == null ? "" : (cfg.Proyek ?? "");
                Avail(proj, Directory.Exists(pd), "Buka folder proyek",
                    string.IsNullOrEmpty(pd) ? "Buka folder proyek - belum diatur" : "Buka folder proyek - tidak ditemukan",
                    string.IsNullOrEmpty(pd) ? "Atur folder proyek di Pengaturan." : pd);
                string dd = DownloadsDir();
                Avail(dl, Directory.Exists(dd), "Buka folder Downloads", "Buka folder Downloads - tidak ditemukan", dd);
                string he = HomeEnv(), pe = ProjEnv(), wc = WslConfig();
                Avail(envHome, File.Exists(he), "Buka .env (profil pengguna)", "Buka .env (profil pengguna) - tidak ada", he);
                Avail(envProj, !string.IsNullOrEmpty(pe) && File.Exists(pe), "Buka .env (folder proyek)",
                    string.IsNullOrEmpty(pe) ? "Buka .env (folder proyek) - belum diatur" : "Buka .env (folder proyek) - tidak ada",
                    string.IsNullOrEmpty(pe) ? "Atur folder proyek di Pengaturan." : pe);
                Avail(wslc, File.Exists(wc), "Buka .wslconfig", "Buka .wslconfig - tidak ada", wc);
                string snap = PipSnap();
                bool hasSnap = File.Exists(snap);
                Avail(pipRb, hasSnap && !busy, "Pulihkan paket Python (sebelum update)",
                    busy ? "Pulihkan paket Python - sedang sibuk" : "Pulihkan paket Python - belum ada cadangan",
                    busy ? "Tunggu tugas yang sedang berjalan selesai."
                         : (hasSnap ? "Mengembalikan paket .venv ke daftar versi sebelum update server.py yang terakhir. " + snap
                                    : "Cadangan dibuat otomatis saat Update server.py; belum ada. " + snap));
                string ovSnap = OverlaySnap();
                bool hasOv = File.Exists(ovSnap);
                Avail(ovRb, hasOv && !busy, "Pulihkan paket overlay (sebelum update)",
                    busy ? "Pulihkan paket overlay - sedang sibuk" : "Pulihkan paket overlay - belum ada cadangan",
                    busy ? "Tunggu tugas yang sedang berjalan selesai."
                         : (hasOv ? "Mengembalikan package.json dan package-lock.json ke keadaan sebelum update overlay yang terakhir, lalu npm install. " + ovSnap
                                  : "Cadangan dibuat otomatis saat Update overlay; belum ada. " + ovSnap));
                bool projOk = !string.IsNullOrEmpty(pd) && Directory.Exists(pd);
                Avail(bkNow, projOk && !busy, "Cadangkan proyek sekarang",
                    busy ? "Cadangkan proyek - sedang sibuk" : "Cadangkan proyek - folder proyek belum diatur",
                    busy ? "Tunggu tugas yang sedang berjalan selesai."
                         : "Menyalin proyek + .env ke " + (projOk ? Path.Combine(pd, "_cadangan") : "_cadangan") + " (tanpa .venv, node_modules, vv-engine, log; 5 terakhir disimpan).");
                string lastBk = LatestBackupName();
                Avail(bkRest, projOk && !busy && lastBk != null, "Pulihkan cadangan proyek (terbaru)",
                    busy ? "Pulihkan cadangan proyek - sedang sibuk" : "Pulihkan cadangan proyek - belum ada cadangan",
                    lastBk != null ? "Mengembalikan berkas proyek dan .env dari cadangan " + lastBk + ". Keadaan sekarang dicadangkan dulu." : "Belum ada cadangan.");
            };
            m.Opening += delegate { toolsRefresh(); };
            return m;
        }

        void StartBoot()
        {
            if (log == null || bootTimer != null) return;
            bootLines = new List<Func<string>>();
            bootLines.Add(delegate { return "> BOOT SEQUENCE // IRIS LAUNCHER V" + AppInfo.Version; });
            bootLines.Add(delegate
            {
                bool ok = !string.IsNullOrEmpty(cfg.Proyek) && Directory.Exists(cfg.Proyek);
                return "> PROJECT LINK ........... " + (ok ? "OK" : "BELUM DIATUR");
            });
            bootLines.Add(delegate { return "> DISTRO ................. " + (string.IsNullOrEmpty(cfg.Distro) ? "-" : cfg.Distro.ToUpperInvariant()); });
            bootLines.Add(delegate { return probed ? "> SERVICE PROBE .......... " + CountOn() + "/6 ONLINE" : null; });   // null = tunggu probe pertama
            bootLines.Add(delegate { return "> SYSTEM READY_"; });
            bootTimer = new System.Windows.Forms.Timer(); bootTimer.Interval = 22;
            bootTimer.Tick += delegate { BootTick(2); };
            log.SelectionStart = log.TextLength; log.SelectionLength = 0;
            AppendPart("\r\n", Theme.Accent);
            bootTimer.Start();
        }

        int CountOn() { int n = 0; foreach (bool b in OnArr()) if (b) n++; return n; }

        void BootTick(int chars)
        {
            if (bootCur == null)
            {
                if (bootLines.Count == 0) { bootTimer.Stop(); return; }
                string nx = bootLines[0]();
                if (nx == null)
                {
                    if (++bootWait < 120) return;   // tunggu sampai ~2,6 dtk
                    nx = "> SERVICE PROBE .......... TIMEOUT";
                }
                bootCur = nx; bootLines.RemoveAt(0); bootPos = 0; bootWait = 0;
            }
            Color c = bootLines.Count == 0 ? Theme.Shine : Theme.Accent;
            int n = Math.Min(chars, bootCur.Length - bootPos);
            AppendPart(bootCur.Substring(bootPos, n), c);
            bootPos += n;
            if (bootPos >= bootCur.Length)
            {
                AppendPart("\r\n", c);
                bootCur = null;
                log.SelectionColor = log.ForeColor;
                LogToBottom();
            }
        }

        void FinishBoot()
        {
            try
            {
                bootWait = 1000;   // jangan menunggu probe lagi
                while (bootCur != null || bootLines.Count > 0)
                    BootTick(1000);
            }
            finally { bootTimer.Stop(); }
        }

        void OpenDoctorReport()
        {
            try { using (DoctorForm f = new DoctorForm(doctorLines, CopyDoctor)) f.ShowDialog(this); }
            catch (Exception ex) { Log("GAGAL membuka laporan Doctor: " + ex.Message); }
        }

        void OpenHistory()
        {
            try { using (HistoryForm f = new HistoryForm()) f.ShowDialog(this); }
            catch (Exception ex) { Log("GAGAL membuka riwayat: " + ex.Message); }
        }

        void OpenLogViewer()
        {
            if (string.IsNullOrEmpty(cfg.Proyek) || !Directory.Exists(cfg.Proyek)) { Log("Folder proyek belum diatur."); return; }
            if (logForm != null && !logForm.IsDisposed) { logForm.Activate(); return; }
            logForm = new LogForm(cfg.Proyek);
            logForm.Show(this);
        }

        // Log besar (> 5 MB) dipindah ke *.log.old (satu generasi); arsip .old yang lebih dari 14 hari dihapus.
        // Berkas yang sedang dipakai proses lain (mis. log server yang sedang jalan) dilewati.
        void RotateLogs(bool manual)
        {
            if (!manual && !cfg.RotasiLog) return;
            if (string.IsNullOrEmpty(cfg.Proyek) || !Directory.Exists(cfg.Proyek)) { if (manual) Log("Folder proyek belum diatur."); return; }
            long batas = manual ? 1024L * 1024L : 5L * 1024L * 1024L;
            int dirotasi = 0, dihapus = 0, dilewati = 0;
            try
            {
                foreach (string f in Directory.GetFiles(Directory.Exists(Path.Combine(cfg.Proyek, "storage", "logs")) ? Path.Combine(cfg.Proyek, "storage", "logs") : cfg.Proyek, "iris-*.log"))
                {
                    try
                    {
                        if (new FileInfo(f).Length <= batas) continue;
                        string arsip = f + ".old";
                        if (File.Exists(arsip)) File.Delete(arsip);
                        File.Move(f, arsip);
                        dirotasi++;
                    }
                    catch { dilewati++; }
                }
                foreach (string f in Directory.GetFiles(Directory.Exists(Path.Combine(cfg.Proyek, "storage", "logs")) ? Path.Combine(cfg.Proyek, "storage", "logs") : cfg.Proyek, "iris-*.log.old"))
                {
                    try
                    {
                        if ((DateTime.Now - File.GetLastWriteTime(f)).TotalDays > 14) { File.Delete(f); dihapus++; }
                    }
                    catch { }
                }
            }
            catch { }
            if (dirotasi > 0 || dihapus > 0 || manual)
                Log("Rapikan log: " + dirotasi + " dipindah ke arsip (.old), " + dihapus + " arsip lama dihapus"
                    + (dilewati > 0 ? ", " + dilewati + " sedang dipakai (dilewati)" : "") + ".");
        }

        // ------------------------------------------------------------ v1.1: hasil Doctor
        void ApplyDoctorBadge()
        {
            int warn = 0, gagal = 0;
            foreach (string l in doctorLines)
            {
                if (l.StartsWith("[WARN")) warn++;
                else if (l.StartsWith("[GAGAL")) gagal++;
            }
            string baseText = "\u2695  Doctor";
            if (doctorLines.Count == 0) { doctorColor = Theme.BtnDoctor; btnDoctor.Text = baseText; }
            else if (gagal > 0) { doctorColor = ColorTranslator.FromHtml("#8A2A4D"); btnDoctor.Text = baseText + "  (" + gagal + " GAGAL)"; }
            else if (warn > 0) { doctorColor = ColorTranslator.FromHtml("#7A5E12"); btnDoctor.Text = baseText + "  (" + warn + " WARN)"; }
            else { doctorColor = ColorTranslator.FromHtml("#1F6B43"); btnDoctor.Text = baseText + "  \u2713"; }
            btnDoctor.BackColor = busy ? Theme.BtnOff : doctorColor;
            btnDoctor.FlatAppearance.MouseOverBackColor = ControlPaint.Light(doctorColor, 0.15F);
            if (doctorLines.Count > 0) Log("Laporan ringkas: menu Alat > Lihat laporan Doctor.");
        }

        static string Mask(string t, string what, string repl)
        {
            if (string.IsNullOrEmpty(what)) return t;
            what = what.TrimEnd('\\', '/');
            if (what.Length < 4) return t;
            return Regex.Replace(t, Regex.Escape(what), repl, RegexOptions.IgnoreCase);
        }

        void CopyDoctor()
        {
            if (doctorLines.Count == 0) { Log("Belum ada hasil Doctor. Jalankan Doctor dulu."); return; }
            string t = string.Join("\r\n", doctorLines.ToArray());
            t = Mask(t, cfg.Proyek, "<PROYEK>");
            t = Mask(t, HomeDir(), "<HOME>");
            try
            {
                Clipboard.SetText(t);
                Log("Laporan Doctor disalin (" + doctorLines.Count + " baris; jalur proyek dan profil Windows disamarkan).");
            }
            catch (Exception ex) { Log("GAGAL menyalin: " + ex.Message); }
        }

        // ------------------------------------------------------------ ekspor laporan masalah
        string Samarkan(string t)
        {
            t = Mask(t, cfg.Proyek, "<PROYEK>");
            t = Mask(t, HomeDir(), "<HOME>");
            string u = Environment.UserName;
            if (!string.IsNullOrEmpty(u) && u.Length >= 3) t = Regex.Replace(t, @"\b" + Regex.Escape(u) + @"\b", "<USER>", RegexOptions.IgnoreCase);
            t = Regex.Replace(t, @"(?i)\b(bearer|basic)\s+[A-Za-z0-9._~+/=\-]{8,}", "$1 ***");
            t = Regex.Replace(t, @"(?i)([A-Za-z0-9_\-]*(?:token|secret|password|passwd|pwd|api[_\-]?key|authorization|cookie)[A-Za-z0-9_\-]*[""']?\s*[:=]\s*[""']?)(?!(?:bearer|basic)\b)[^\s""'&,;]+", "$1***");
            t = Regex.Replace(t, @"([?&](?:key|pass|sig)=)[^&\s""']+", "$1***");
            t = Regex.Replace(t, @"\b(sk|ghp|gho|github_pat|xox[bap])[-_][A-Za-z0-9_\-]{10,}", "***");
            t = Regex.Replace(t, @"(://)[^/\s""']+@", "$1***@");
            t = Regex.Replace(t, @"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}", "<EMAIL>");
            return t;
        }

        // Baris terakhir sebuah log; berkas yang sedang ditulis proses lain tetap bisa dibaca.
        static string Ekor(string path, int maks)
        {
            Queue<string> q = new Queue<string>();
            using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (StreamReader r = new StreamReader(fs, Encoding.UTF8, true))
            {
                string line;
                while ((line = r.ReadLine()) != null)
                {
                    q.Enqueue(line.Length > 2000 ? line.Substring(0, 2000) + " ..." : line);
                    if (q.Count > maks) q.Dequeue();
                }
            }
            return string.Join("\r\n", q.ToArray());
        }

        void Masukkan(ZipArchive z, string nama, string isi)
        {
            using (StreamWriter w = new StreamWriter(z.CreateEntry(nama).Open(), new UTF8Encoding(true))) w.Write(Samarkan(isi));
        }

        void TambahBerkas(ZipArchive z, string path, string nama)
        {
            try { if (File.Exists(path)) Masukkan(z, nama, Ekor(path, 500)); }
            catch (Exception ex) { Log("Laporan: " + nama + " dilewati (" + ex.Message + ")"); }
        }

        void EksporLaporan()
        {
            if (MessageBox.Show(this,
                    "Membuat zip berisi hasil Doctor, riwayat, dan 500 baris terakhir tiap log ke folder Downloads.\r\n\r\n" +
                    "Token, sandi, email, dan nama pengguna disamarkan otomatis, tetapi log bisa memuat isi percakapan atau data lain. Periksa isinya sebelum dibagikan.\r\n\r\nLanjutkan?",
                    "Ekspor laporan masalah", MessageBoxButtons.YesNo, MessageBoxIcon.Information) != DialogResult.Yes) return;
            string zip = null;
            try
            {
                string dir = DownloadsDir();
                Directory.CreateDirectory(dir);
                zip = Path.Combine(dir, "iris-laporan-" + DateTime.Now.ToString("yyyyMMdd-HHmmss-fff") + ".zip");
                using (ZipArchive z = ZipFile.Open(zip, ZipArchiveMode.Create))
                {
                    Masukkan(z, "info.txt", "Iris Launcher " + AppInfo.Version + "\r\nWaktu: " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                        + "\r\nWindows: " + Environment.OSVersion.VersionString + "\r\nDistro: " + cfg.Distro + "\r\nProyek: " + cfg.Proyek);
                    Masukkan(z, "doctor.txt", doctorLines.Count == 0 ? "Doctor belum dijalankan pada sesi ini." : string.Join("\r\n", doctorLines.ToArray()));
                    TambahBerkas(z, History.FilePath(), "riwayat.log");
                    TambahBerkas(z, Res.HistoryFile(), "update-history.log");
                    if (!string.IsNullOrEmpty(cfg.Proyek) && Directory.Exists(cfg.Proyek))
                        foreach (string f in Directory.GetFiles(Directory.Exists(Path.Combine(cfg.Proyek, "storage", "logs")) ? Path.Combine(cfg.Proyek, "storage", "logs") : cfg.Proyek, "iris-*.log")) TambahBerkas(z, f, "log/" + Path.GetFileName(f));
                }
                Log("Laporan masalah disimpan: " + Path.GetFileName(zip) + " (folder Downloads). Periksa isinya sebelum dibagikan.");
                Process.Start(AppInfo.WinDir("explorer.exe"), "/select," + AppInfo.Quote(zip));
            }
            catch (Exception ex)
            {
                Log("GAGAL membuat laporan: " + ex.Message);
            }
        }

        // ------------------------------------------------------------ v1.1: preset / rantai layanan
        void StartChain(string nama, int[] urut)
        {
            if (busy || !Ready()) return;
            chainCancel = false;
            Log("");
            Log("Preset: " + nama);
            ChainStep(urut, 0);
        }

        void ChainStep(int[] urut, int k)
        {
            if (chainCancel) return;
            if (k >= urut.Length) { Log("Preset selesai."); return; }
            RunService(urut[k], true, delegate (int code)
            {
                // BeginInvoke: Run() baru boleh dipanggil setelah SetBusy(false) selesai
                try { BeginInvoke((Action)delegate { ChainStep(urut, k + 1); }); } catch { }
            });
        }

        void RunService(int i, bool nyala, Action<int> after)
        {
            string a = "-Nama " + ChipKey[i] + " -Aksi " + (nyala ? "nyala" : "mati")
                + " -Distro " + Q(cfg.Distro) + " -TungguDetik " + cfg.TungguDetik;
            if (!string.IsNullOrEmpty(cfg.Proyek)) a += " -Proyek " + Q(cfg.Proyek);
            if (!cfg.Penjaga) a += " -TanpaPenjaga";
            if (!cfg.VoiceGpu) a += " -TanpaGPU";

            busyChip = i; errChip = -1;
            busyCaption = nyala ? "Menyalakan..." : "Mematikan...";
            UpdateChips();
            Run(ChipName[i] + ": " + (nyala ? "nyalakan" : "matikan"), "iris-service.ps1", a,
                delegate (int code)
                {
                    busyChip = -1;
                    if (code != 0) errChip = i;
                    UpdateChips();
                    if (after != null) after(code);
                });
            if (!busy) { busyChip = -1; UpdateChips(); }
        }

        // ------------------------------------------------------------ status
        static bool Alive(string url) { int ms; return Alive(url, out ms); }

        // ms = waktu sampai respons pertama (v1.4); -1 bila tidak menjawab.
        static bool Alive(string url, out int ms)
        {
            ms = -1;
            Stopwatch sw = Stopwatch.StartNew();
            try
            {
                HttpWebRequest r = (HttpWebRequest)WebRequest.Create(url);
                r.Method = "GET"; r.Timeout = 1500; r.ReadWriteTimeout = 1500;
                r.AllowAutoRedirect = false; r.Proxy = null;
                using (WebResponse w = r.GetResponse()) { ms = (int)sw.ElapsedMilliseconds; return true; }
            }
            catch (WebException ex)
            {
                // Respons galat (404, 401, dst.) tetap berarti layanan hidup, tetapi harus ditutup supaya koneksinya
                // kembali ke kolam. Bila dibiarkan, batas koneksi per alamat habis dan probe berikutnya timeout
                // (chip salah menampilkan "Mati").
                if (ex.Response == null) return false;
                ms = (int)sw.ElapsedMilliseconds;
                try { ex.Response.Close(); } catch { }
                return true;
            }
            catch { return false; }
        }

        static bool AnyProc(string name)
        {
            try
            {
                Process[] ps = Process.GetProcessesByName(name);
                bool any = ps.Length > 0;
                foreach (Process x in ps) x.Dispose();
                return any;
            }
            catch { return false; }
        }

        static bool OverlayUp(string proyek)
        {
            try
            {
                string prefix = (proyek ?? "").TrimEnd('\\', '/') + "\\";
                Process[] ps = Process.GetProcessesByName("electron");
                if (ps.Length == 0) return false;
                bool unknown = false;
                bool found = false;
                foreach (Process p in ps)
                {
                    try
                    {
                        if (!found)
                        {
                            string f = p.MainModule.FileName;
                            if (f.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) found = true;
                        }
                    }
                    catch { unknown = true; }
                    p.Dispose();
                }
                return found || unknown;
            }
            catch { return false; }
        }

        Probe DoProbe(string proyek)
        {
            Probe p = new Probe();
            Thread[] th = new Thread[4];
            th[0] = new Thread(delegate () { int ms; p.Voice = Alive("http://127.0.0.1:50021/version", out ms); p.VoiceMs = ms; });
            th[1] = new Thread(delegate () { int ms; p.Router = Alive("http://127.0.0.1:20128/", out ms); p.RouterMs = ms; });
            th[2] = new Thread(delegate () { int ms; p.Hermes = Alive("http://127.0.0.1:8642/health", out ms); p.HermesMs = ms; });
            // /ping, bukan /health: /health ikut memeriksa Hermes dll., jadi lambat saat Hermes mati dan melewati batas 1,5 detik
            // (server.py lama tanpa /ping membalas 404, itu tetap dihitung hidup)
            th[3] = new Thread(delegate () { int ms; p.Server = Alive("http://127.0.0.1:8765/ping", out ms); p.ServerMs = ms; });
            foreach (Thread x in th) { x.IsBackground = true; x.Start(); }
            p.Wsl = AnyProc("vmmemWSL") || AnyProc("vmmem");
            p.Overlay = OverlayUp(proyek);
            foreach (Thread x in th) x.Join(4000);
            p.RamPct = AppInfo.RamPercent();
            if (p.Wsl) p.WslMB = ProcMB("vmmemWSL") + ProcMB("vmmem");
            if (p.Overlay) p.OverlayMB = OverlayMB(proyek);
            return p;
        }

        void Refresh2()
        {
            if (probing || IsDisposed) return;
            probing = true;
            string proyek = cfg.Proyek;
            ThreadPool.QueueUserWorkItem(delegate
            {
                Probe p = null;
                try { p = DoProbe(proyek); } catch { }
                UI(delegate { if (p != null) Apply(p); probing = false; });
            });
        }

        void UpdateChips()
        {
            bool[] on = new bool[] { last.Wsl, last.Voice, last.Router, last.Hermes, last.Server, last.Overlay };
            DateTime nowT = DateTime.Now;
            for (int i = 0; i < 6; i++)
            {
                ServiceChip c = chips[i];
                if (on[i]) { if (since[i] == DateTime.MinValue) since[i] = nowT; } else since[i] = DateTime.MinValue;
                if (on[i] && errChip == i) errChip = -1;
                c.Latency = on[i] ? LatMs(i) : -1;
                if (busyChip == i) { c.Caption = busyCaption; c.State = ChipState.Busy; }
                else if (sideChips.Contains(i)) { c.Caption = "Mematikan..."; c.State = ChipState.Busy; }
                else if (on[i]) { c.Caption = "Hidup" + UpShort(nowT - since[i]); c.State = ChipState.On; }
                else if (errChip == i) { c.Caption = "Gagal (lihat log)"; c.State = ChipState.Err; }
                else { c.Caption = "Mati"; c.State = ChipState.Off; }
            }
            int cnt = 0; for (int k = 0; k < 6; k++) if (on[k]) cnt++;
            pill.SetCount(cnt, 6);
            if (hud != null) hud.SetData(last.RamPct, cnt, 6);
            UpdateTray(cnt);
        }

        void Apply(Probe p)
        {
            last = p; probed = true;
            UpdateChips();
            UpdateRam(p);
            CekHematRam(p);
            if (spark != null && p.RamPct >= 0) { spark.Add(p.RamPct); tip.SetToolTip(spark, spark.Summary()); }
            RefreshChipTips();
            CheckTransitions(p);
        }

        // ------------------------------------------------------------ menjalankan skrip
        void SetBusy(bool b, string status)
        {
            busy = b;
            btnStart.Enabled = !b; btnStop.Enabled = !b; btnDoctor.Enabled = !b; btnPreset.Enabled = !b; btnUpdate.Enabled = !b; btnBackup.Enabled = !b;
            Color off = Theme.BtnOff;
            btnStart.BackColor = b ? off : Theme.BtnStart; btnStop.BackColor = b ? off : Theme.BtnStop;
            btnDoctor.BackColor = b ? off : doctorColor; btnPreset.BackColor = b ? off : Theme.BtnDoctor;
            btnUpdate.BackColor = b ? off : UpdColor(); btnBackup.BackColor = b ? off : Theme.BtnDoctor;
            btnCancel.Visible = b;
            if (headPanel != null) headPanel.Busy = b;
            if (hud != null) hud.Busy = b;
            lblStatus.Set(b ? StatusKind.Busy : (status != null && status.IndexOf("peringatan", StringComparison.OrdinalIgnoreCase) >= 0 ? StatusKind.Warn : (string.IsNullOrEmpty(status) || status.StartsWith("Siap") ? StatusKind.Idle : StatusKind.Ok)), status);
            Cursor = b ? Cursors.AppStarting : Cursors.Default;
        }

        bool Ready()
        {
            if (Settings.IsProject(cfg.Proyek)) return true;
            MessageBox.Show(this, "Folder proyek belum benar (server.py tidak ditemukan). Atur dulu di Pengaturan.",
                "Iris Launcher", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            OpenSettings();
            return Settings.IsProject(cfg.Proyek);
        }

        string P(string name) { return AppInfo.Quote(Path.Combine(Res.ScriptDir(), name)); }
        string Q(string v) { return AppInfo.Quote(v); }

        void Run(string title, string script, string args) { Run(title, script, args, null); }

        void Run(string title, string script, string args, Action<int> done)
        {
            if (busy) return;
            try { Res.EnsureScripts(); } catch (Exception ex) { Log("[GAGAL] " + ex.Message); return; }
            if (Res.IsMissing(script)) { Log("[GAGAL] " + script + " tidak tertanam di exe ini, jadi \"" + title + "\" tidak bisa dijalankan. Bangun ulang exe dengan berkas itu di folder sumber (lihat build.bat)."); return; }
            Log("");
            runTitle = title;
            if (title == "Doctor") doctorLines.Clear();
            DateTime mulai = DateTime.Now;
            Log("=== " + title + "  (" + mulai.ToString("HH:mm:ss") + ") ===");
            lastLine = mulai; inRun = true;
            History.Add(title + " dimulai");
            SetBusy(true, title + " ...");

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = AppInfo.PowerShellExe();
            psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File " + P(script) + " " + args;
            psi.UseShellExecute = false; psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true; psi.RedirectStandardError = true;
            psi.EnvironmentVariables["IRIS_LAUNCHER_EXE"] = Application.ExecutablePath;   // diwarisi overlay: menu Keluar memanggil launcher ini
            psi.EnvironmentVariables["IRIS_DISTRO"] = cfg.Distro ?? "Ubuntu";   // v1.3.5: diwarisi overlay: mode tidur VOICEVOX memanggil iris-service.ps1 dengan distro dan pilihan GPU yang sama
            psi.EnvironmentVariables["IRIS_VOICE_GPU"] = cfg.VoiceGpu ? "1" : "0";
            psi.StandardOutputEncoding = Encoding.UTF8; psi.StandardErrorEncoding = Encoding.UTF8;

            Thread th = new Thread(delegate ()
            {
                int code = -1;
                try
                {
                    Process p = new Process(); p.StartInfo = psi;
                    p.OutputDataReceived += delegate (object s, DataReceivedEventArgs e) { if (e.Data != null) { string d = e.Data; UI(delegate { Log(d); }); } };
                    p.ErrorDataReceived += delegate (object s, DataReceivedEventArgs e) { if (e.Data != null) { string d = e.Data; UI(delegate { Log(d); }); } };
                    p.Start();
                    current = p;
                    p.BeginOutputReadLine(); p.BeginErrorReadLine();
                    // Sengaja pakai batas waktu terbatas: proses anak (server.py, overlay) bisa memegang pipa,
                    // dan WaitForExit() tanpa argumen akan menunggu pipa itu tertutup.
                    while (!p.WaitForExit(100)) { }   // v1.4.2: 100 ms (bukan 500) supaya selesai terdeteksi cepat
                    Thread.Sleep(250);
                    code = p.ExitCode;
                }
                catch (Exception ex) { string m = ex.Message; UI(delegate { Log("[GAGAL] Tidak bisa menjalankan PowerShell: " + m); }); }
                current = null;
                int c = code;
                UI(delegate
                {
                    inRun = false;
                    lastRunEnd = DateTime.Now;
                    Log("--- selesai (kode " + c + ", " + (int)Math.Round((DateTime.Now - mulai).TotalSeconds) + " detik) ---");
                    History.Add(title + " selesai (kode " + c + ", " + (int)Math.Round((DateTime.Now - mulai).TotalSeconds) + " dtk)");
                    if (done != null) { try { done(c); } catch { } }
                    SetBusy(false, c == 0 ? "Selesai." : "Selesai dengan peringatan atau galat (lihat log).");
                    Refresh2();
                    if (pendingCloseStop) { pendingCloseStop = false; StopAndClose(); }
                });
            });
            th.IsBackground = true; th.Start();
        }

        void CancelRun()
        {
            chainCancel = true;
            Process p = current;
            if (p == null) return;
            try
            {
                Process.Start(new ProcessStartInfo(AppInfo.Sys32("taskkill.exe"), "/PID " + p.Id + " /T /F") { CreateNoWindow = true, UseShellExecute = false });
                Log("Dibatalkan oleh pengguna.");
            }
            catch (Exception ex) { Log("[GAGAL] " + ex.Message); }
        }

        void DoStart()
        {
            if (busy || !Ready()) return;
            if (!last.Server) RotateLogs(false);
            string a = "-Proyek " + Q(cfg.Proyek) + " -Distro " + Q(cfg.Distro) + " -TungguDetik " + cfg.TungguDetik;
            if (!cfg.Penjaga) a += " -TanpaPenjaga";
            if (!cfg.Overlay) a += " -TanpaOverlay";
            if (!cfg.VoiceGpu) a += " -TanpaGPU";
            Run("Start", "iris-start.ps1", a);
        }

        void DoStop()
        {
            if (busy || !Ready()) return;
            if (cfg.StopSemua && cfg.KonfirmasiStop)
            {
                DialogResult r = MessageBox.Show(this,
                    "Overlay, server.py, Hermes, 9Router, VOICEVOX, dan WSL akan dimatikan.\r\n\r\nTugas /agen yang sedang dikerjakan Hermes akan terputus. Lanjutkan?",
                    "Stop", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                if (r != DialogResult.Yes) return;
            }
            Run("Stop", "iris-stop.ps1", cfg.StopArgs());
        }

        // Jalankan iris-stop.ps1, lalu tutup jendela. Dipakai saat launcher ditutup dan saat overlay meminta Keluar.
        void StopAndClose()
        {
            if (busy && runTitle.StartsWith("Stop (launcher")) return;   // penutupan sudah berjalan
            if (busy)
            {
                pendingCloseStop = true;
                if (!runTitle.StartsWith("Stop")) CancelRun();   // Stop yang sedang jalan dibiarkan selesai, jangan dipotong
                return;
            }
            Run("Stop (launcher ditutup)", "iris-stop.ps1", cfg.StopArgs(), delegate (int c)
            {
                closeNow = true;
                try { BeginInvoke((Action)delegate { Close(); }); } catch { }
            });
            if (!busy) { closeNow = true; Close(); }   // Run menolak mulai (skrip tidak bisa disiapkan): jangan terjebak
        }

        // Menu Keluar di overlay memanggil "IrisLauncher.exe --stop-all": instance ini menerima sinyalnya dan mematikan semuanya.
        void WatchStopSignal()
        {
            try
            {
                stopEvt = new EventWaitHandle(false, EventResetMode.AutoReset, "IrisLauncher.StopAll");
                Thread th = new Thread(delegate ()
                {
                    while (true)
                    {
                        try { stopEvt.WaitOne(); } catch { return; }
                        UI(delegate
                        {
                            Log("Overlay meminta keluar: mematikan semua layanan.");
                            if (Settings.IsProject(cfg.Proyek)) StopAndClose();
                            else { closeNow = true; Close(); }
                        });
                    }
                });
                th.IsBackground = true; th.Start();
            }
            catch { }
        }

        // Klik chip: nyalakan atau matikan HANYA layanan itu.
        void Toggle(int i)
        {
            if (busy)
            {
                if (updKeys != null) SideStop(i);   // saat update: hanya layanan yang tidak terlibat yang boleh dimatikan
                return;
            }
            bool[] on = new bool[] { last.Wsl, last.Voice, last.Router, last.Hermes, last.Server, last.Overlay };
            bool nyala = !on[i];
            if (i >= 4 && !Ready()) return;

            if (!nyala && cfg.KonfirmasiStop && (i == 0 || i == 3))
            {
                string msg = i == 0
                    ? "WSL akan dimatikan. 9Router dan Hermes ikut mati karena berjalan di dalam WSL (VOICEVOX ikut mati hanya bila masih dijalankan di WSL).\r\n\r\nTugas /agen yang sedang jalan akan terputus. Lanjutkan?"
                    : "Hermes akan dimatikan (WSL, 9Router, dan VOICEVOX tidak disentuh).\r\n\r\nTugas /agen yang sedang jalan akan terputus. Lanjutkan?";
                DialogResult r = MessageBox.Show(this, msg, ChipName[i], MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                if (r != DialogResult.Yes) return;
            }

            RunService(i, nyala, null);
        }

        // ------------------------------------------------------------ matikan layanan lain saat update berjalan
        // Alasan kunci: null = boleh dimatikan; selain itu teks alasan kenapa tidak boleh.
        string SideLock(int i)
        {
            if (updKeys == null) return "Tidak sedang update.";
            string k = ChipKey[i];
            if (updKeys.Contains(k)) return "sedang di-update";
            if (updKeys.Contains("wsl") && i <= 3) return "ikut dimatikan dan dinyalakan lagi oleh update WSL";
            if (i == 0 && (updKeys.Contains("router") || updKeys.Contains("hermes") || updKeys.Contains("apt")))
                return "update 9Router / Hermes / paket Ubuntu berjalan di dalam WSL";
            if (sideChips.Contains(i)) return "sedang dimatikan";
            return null;
        }

        void SideStop(int i)
        {
            bool[] on = new bool[] { last.Wsl, last.Voice, last.Router, last.Hermes, last.Server, last.Overlay };
            string why = SideLock(i);
            if (why != null)
            {
                Log(ChipName[i] + " tidak bisa dimatikan sekarang: " + why + ".");
                return;
            }
            if (!on[i])
            {
                Log(ChipName[i] + " sudah mati. Selama update hanya bisa mematikan layanan, tidak menyalakan.");
                return;
            }
            if (i >= 4 && !Settings.IsProject(cfg.Proyek)) return;
            if (cfg.KonfirmasiStop && (i == 0 || i == 3))
            {
                string msg = i == 0
                    ? "WSL akan dimatikan. 9Router dan Hermes ikut mati karena berjalan di dalam WSL (VOICEVOX ikut mati hanya bila masih dijalankan di WSL).\r\n\r\nUpdate yang sedang berjalan tidak terganggu. Tugas /agen yang sedang jalan akan terputus. Lanjutkan?"
                    : "Hermes akan dimatikan (WSL, 9Router, dan VOICEVOX tidak disentuh).\r\n\r\nUpdate yang sedang berjalan tidak terganggu. Tugas /agen yang sedang jalan akan terputus. Lanjutkan?";
                if (MessageBox.Show(this, msg, ChipName[i], MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
                if (updKeys == null || SideLock(i) != null) return;   // update bisa selesai / berubah saat dialog terbuka
            }
            RunSide(i);
        }

        // Jalankan iris-service.ps1 -Aksi mati di proses sendiri, terpisah dari proses update (busy/current tidak disentuh).
        void RunSide(int i)
        {
            string script = "iris-service.ps1";
            if (!File.Exists(Path.Combine(Res.ScriptDir(), script)))
            {
                try { Res.ExtractScripts(); } catch (Exception ex) { Log("[GAGAL] " + ex.Message); return; }
            }
            string a = "-Nama " + ChipKey[i] + " -Aksi mati -Distro " + Q(cfg.Distro) + " -TungguDetik " + cfg.TungguDetik;
            if (!string.IsNullOrEmpty(cfg.Proyek)) a += " -Proyek " + Q(cfg.Proyek);
            if (!cfg.Penjaga) a += " -TanpaPenjaga";
            if (!cfg.VoiceGpu) a += " -TanpaGPU";

            string tag = "[" + ChipName[i] + "] ";
            sideChips.Add(i); if (errChip == i) errChip = -1;
            UpdateChips();
            Log(tag + "dimatikan selagi update berjalan...");

            try { Res.EnsureScripts(); } catch { }
            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = AppInfo.PowerShellExe();
            psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File " + P(script) + " " + a;
            psi.UseShellExecute = false; psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true; psi.RedirectStandardError = true;
            psi.StandardOutputEncoding = Encoding.UTF8; psi.StandardErrorEncoding = Encoding.UTF8;

            Thread th = new Thread(delegate ()
            {
                int code = -1;
                try
                {
                    Process p = new Process(); p.StartInfo = psi;
                    p.OutputDataReceived += delegate (object s, DataReceivedEventArgs e) { if (e.Data != null) { string d = e.Data; UI(delegate { Log(tag + d); }); } };
                    p.ErrorDataReceived += delegate (object s, DataReceivedEventArgs e) { if (e.Data != null) { string d = e.Data; UI(delegate { Log(tag + d); }); } };
                    p.Start();
                    p.BeginOutputReadLine(); p.BeginErrorReadLine();
                    while (!p.WaitForExit(100)) { }
                    Thread.Sleep(200);
                    code = p.ExitCode;
                }
                catch (Exception ex) { string m = ex.Message; UI(delegate { Log(tag + "[GAGAL] Tidak bisa menjalankan PowerShell: " + m); }); }
                int c = code;
                UI(delegate
                {
                    sideChips.Remove(i);
                    if (c != 0) { errChip = i; Log(tag + "GAGAL mematikan (kode " + c + ")."); }
                    else Log(tag + "sudah mati.");
                    UpdateChips();
                    Refresh2();
                });
            });
            th.IsBackground = true; th.Start();
        }

        void LogSideHint()
        {
            List<string> bebas = new List<string>();
            bool[] on = new bool[] { last.Wsl, last.Voice, last.Router, last.Hermes, last.Server, last.Overlay };
            for (int i = 0; i < 6; i++) if (on[i] && SideLock(i) == null) bebas.Add(ChipName[i]);
            if (bebas.Count > 0)
                Log("Tip: selama update kamu bisa klik chip " + string.Join(", ", bebas.ToArray()) + " untuk mematikannya (layanan yang tidak ikut di-update).");
        }

        // ------------------------------------------------------------ update komponen
        Color UpdColor() { return updCount > 0 ? Theme.BtnHermes : Theme.BtnDoctor; }

        string UpdArgs(string aksi, string nama)
        {
            string a = "-Aksi " + aksi + " -Nama " + nama + " -Proyek " + Q(cfg.Proyek) + " -Distro " + Q(cfg.Distro)
                + " -TungguDetik " + cfg.TungguDetik;
            if (!cfg.VoiceGpu) a += " -TanpaGPU";
            a += " -Launcher " + Q(Application.ExecutablePath) + " -LauncherVersion " + Q(AppInfo.Version);
            if (AppInfo.ReleaseRepo.Length > 0 && System.Text.RegularExpressions.Regex.IsMatch(AppInfo.ReleaseRepo, @"^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$"))
                a += " -LauncherRepo " + Q(AppInfo.ReleaseRepo);
            return a;
        }

        void ParseUpd(string line)
        {
            string[] p = line.Split(new char[] { '|' }, 6);
            if (p.Length < 5) return;
            UpdInfo u = new UpdInfo();
            u.Key = p[1]; u.Ins = p[2]; u.Lat = p[3]; u.Status = p[4]; u.Note = p.Length > 5 ? p[5] : "";
            for (int i = updInfos.Count - 1; i >= 0; i--)
                if (updInfos[i].Key == u.Key) updInfos.RemoveAt(i);
            updInfos.Add(u);
        }

        // Hitung ulang jumlah update, pasang lencana di chip dan warna tombol.
        void ApplyUpd()
        {
            updCount = 0;
            foreach (UpdInfo q in updInfos) if (q.Status == "update") updCount++;
            for (int i = 0; i < chips.Length; i++)
            {
                UpdInfo f = null;
                foreach (UpdInfo u in updInfos) if (u.Key == ChipKey[i]) { f = u; break; }
                bool has = f != null && f.Status == "update";
                chips[i].HasUpdate = has;
                string t = chipTips[i] + "\r\nKlik untuk menyalakan / mematikan.";
                if (has)
                {
                    string v = f.Ins.Length > 0 && f.Lat.Length > 0 ? f.Ins + " -> " + f.Lat : f.Note;
                    t += "\r\nUpdate tersedia: " + v;
                }
                tip.SetToolTip(chips[i], t);
            }
            btnUpdate.Text = "\u2191  Update" + (updCount > 0 ? " (" + updCount + ")" : "");
            if (!busy) btnUpdate.BackColor = UpdColor();
        }

        string UpdNames()
        {
            List<string> n = new List<string>();
            for (int i = 0; i < UpdKey.Length; i++)
                foreach (UpdInfo u in updInfos) if (u.Key == UpdKey[i] && u.Status == "update") n.Add(UpdName[i]);
            return string.Join(", ", n.ToArray());
        }

        // Tunda cek update ~20 detik sesudah launcher dibuka (dan tunggu sampai tidak sibuk), supaya tidak berebut CPU/jaringan
        // dengan Auto-start atau klik "Start semua" tepat saat launcher baru terbuka.
        void DelayedBackgroundCheck()
        {
            System.Windows.Forms.Timer d = new System.Windows.Forms.Timer();
            d.Interval = 20000;
            d.Tick += delegate
            {
                if (busy) return;
                d.Stop(); d.Dispose();
                if (cfg.CekUpdate && Settings.IsProject(cfg.Proyek)) BackgroundCheck();
            };
            d.Start();
        }

        // Cek diam-diam saat launcher dibuka: tidak membangunkan WSL, tidak mengisi log kecuali ada update.
        void BackgroundCheck()
        {
            if (bgChecking) return;
            bgChecking = true;
            string args = UpdArgs("cek", "semua") + " -Diam";
            string ps1 = Path.Combine(Res.ScriptDir(), "iris-update.ps1");
            ThreadPool.QueueUserWorkItem(delegate
            {
                List<string> lines = new List<string>();
                try
                {
                    try { Res.EnsureScripts(); } catch { }
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = AppInfo.PowerShellExe();
                    psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File " + Q(ps1) + " " + args;
                    psi.UseShellExecute = false; psi.CreateNoWindow = true;
                    psi.RedirectStandardOutput = true;
                    psi.StandardOutputEncoding = Encoding.UTF8;
                    using (Process p = new Process())
                    {
                        p.StartInfo = psi;
                        p.OutputDataReceived += delegate (object so, DataReceivedEventArgs ev)
                        {
                            if (ev.Data != null && ev.Data.StartsWith("@@UPD|", StringComparison.Ordinal))
                                lock (lines) { lines.Add(ev.Data); }
                        };
                        p.Start();
                        p.BeginOutputReadLine();
                        if (!p.WaitForExit(240000)) { try { p.Kill(); } catch { } }
                        else Thread.Sleep(300);
                    }
                }
                catch { }
                string[] got;
                lock (lines) { got = lines.ToArray(); }
                UI(delegate
                {
                    bgChecking = false;
                    if (got.Length == 0) return;
                    foreach (string g in got) ParseUpd(g);
                    updChecked = DateTime.Now;
                    ApplyUpd();
                    if (updCount > 0)
                    {
                        string nm = UpdNames();
                        if (nm != lastNotified)
                        {
                            lastNotified = nm;
                            Log("Update tersedia: " + nm + ". Klik tombol Update.");
                            if (cfg.Notifikasi && !Visible) Notify("Iris Launcher", "Update tersedia: " + nm, ToolTipIcon.Info);
                        }
                    }
                    else lastNotified = "";
                });
            });
        }

        static string StatusWord(string st)
        {
            switch (st)
            {
                case "update": return "update tersedia";
                case "terbaru": return "sudah terbaru";
                case "unknown": return "versi terpasang tidak terbaca";
                case "major": return "ada versi mayor (tidak otomatis)";
                case "tidakada": return "tidak ditemukan";
                case "skip": return "dilewati";
                default: return "gagal dicek";
            }
        }

        void LogUpdSummary(string only)
        {
            string filt = "," + only + ",";
            for (int i = 0; i < UpdKey.Length; i++)
                foreach (UpdInfo u in updInfos)
                {
                    if (u.Key != UpdKey[i]) continue;
                    if (only != "semua" && filt.IndexOf("," + u.Key + ",", StringComparison.Ordinal) < 0) continue;
                    string v = u.Ins.Length > 0 && u.Lat.Length > 0 ? u.Ins + " -> " + u.Lat : (u.Ins.Length > 0 ? u.Ins : u.Lat);
                    Log(UpdName[i] + ": " + StatusWord(u.Status) + (v.Length > 0 ? " (" + v + ")" : "") + (u.Note.Length > 0 ? " - " + u.Note : ""));
                }
        }

        void CheckUpdates(bool openAfter) { CheckUpdates(openAfter, "semua"); }

        // only = "semua" atau daftar kunci dipisah koma. Cek sebagian (mis. sesudah update) jauh lebih cepat dan tidak menghapus hasil komponen lain.
        void CheckUpdates(bool openAfter, string only)
        {
            if (busy || !Ready()) return;
            if (only == "semua") updInfos.Clear();
            Run("Cek update", "iris-update.ps1", UpdArgs("cek", only), delegate (int c)
            {
                updChecked = DateTime.Now;
                ApplyUpd();
                LogUpdSummary(only);
                if (openAfter) BeginInvoke((Action)delegate { ShowUpdateDialog(); });
            });
        }

        void DoUpdate()
        {
            if (busy || !Ready()) return;
            if (updInfos.Count == 0 || (DateTime.Now - updChecked).TotalMinutes > 30) { CheckUpdates(true); return; }
            ShowUpdateDialog();
        }

        void ShowUpdateDialog()
        {
            if (busy || IsDisposed) return;
            using (UpdateForm f = new UpdateForm(updInfos, UpdKey, UpdName, updChecked, HasVvBackup()))
            {
                DialogResult r = f.ShowDialog(this);
                if (r == DialogResult.Retry) { CheckUpdates(true); return; }
                if (r == DialogResult.Abort && f.Pulihkan) { RunRollback(); return; }
                if (r == DialogResult.OK && f.Selected.Count > 0) RunUpdate(f.Selected);
            }
        }

        void RunUpdate(List<string> keys)
        {
            List<string> names = new List<string>();
            foreach (string k in keys)
                for (int i = 0; i < UpdKey.Length; i++) if (UpdKey[i] == k) names.Add(UpdName[i]);
            string msg = "Akan di-update: " + string.Join(", ", names.ToArray()) + ".\r\n\r\n"
                + "Layanan yang sedang hidup dimatikan sebentar lalu dinyalakan lagi."
                + (keys.Contains("wsl") ? " Update WSL mematikan WSL beserta isinya." : "")
                + (keys.Contains("voicevox") ? " Update VOICEVOX mengunduh ribuan MB dan butuh beberapa menit." : "")
                + (keys.Contains("apt") ? " Update paket Ubuntu bisa makan beberapa menit." : "")
                + (keys.Contains("launcher") ? " Launcher mengganti exe-nya sendiri, lalu kamu ditawari mulai ulang." : "")
                + (keys.Contains("overlaymayor") ? "\r\n\r\nVERSI MAYOR (mis. Electron) bisa mengubah perilaku overlay. Cadangan dibuat otomatis; bila overlay bermasalah: menu Alat > Pulihkan paket overlay." : "")
                + "\r\nTugas /agen Hermes yang sedang jalan bisa terputus. Lanjutkan?";
            if (MessageBox.Show(this, msg, "Update", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            updKeys = new HashSet<string>(keys);
            if (keys.Contains("overlaymayor")) updKeys.Add("overlay");   // sama-sama menyentuh overlay: kunci chip-nya juga
            Run("Update: " + string.Join(", ", names.ToArray()), "iris-update.ps1", UpdArgs("update", string.Join(",", keys.ToArray())),
                delegate (int c)
                {
                    updKeys = null;
                    // setelah SetBusy(false) selesai: tawarkan mulai ulang bila launcher baru terpasang, kalau tidak cek ulang
                    BeginInvoke((Action)delegate
                    {
                        // chip Overlay yang tadinya "Gagal" (mis. electron.exe hilang) tidak perlu tetap merah setelah paketnya diperbaiki
                        if (c == 0 && (keys.Contains("overlay") || keys.Contains("overlaymayor")) && errChip == 5) { errChip = -1; UpdateChips(); }
                        if (keys.Contains("launcher") && File.Exists(Application.ExecutablePath + ".old")) AskRestart();
                        else CheckUpdates(false, string.Join(",", keys.ToArray()));
                    });
                });
            if (!busy) updKeys = null;   // Run menolak mulai
            else LogSideHint();
        }

        bool HasVvBackup()
        {
            try
            {
                if (string.IsNullOrEmpty(cfg.Proyek) || !Directory.Exists(cfg.Proyek)) return false;
                return Directory.GetDirectories(cfg.Proyek, "vv-engine.bak-*").Length > 0;
            }
            catch { return false; }
        }

        void RunRollback()
        {
            if (busy || !Ready()) return;
            string msg = "VOICEVOX akan dikembalikan ke folder cadangan terakhir (vv-engine.bak-...). Versi yang sekarang dibuang.\r\n\r\nVOICEVOX dimatikan sebentar. Lanjutkan?";
            if (MessageBox.Show(this, msg, "Pulihkan VOICEVOX", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            Run("Pulihkan VOICEVOX", "iris-update.ps1", UpdArgs("pulihkan", "voicevox"),
                delegate (int c) { BeginInvoke((Action)delegate { CheckUpdates(false, "voicevox"); }); });
        }

        // Cadangan proyek + .env (iris-backup.ps1). Disimpan di <proyek>\_cadangan\<waktu>[-label]; 5 terakhir.
        string BackupArgs(string aksi)
        {
            string a = "-Aksi " + aksi + " -Proyek " + Q(cfg.Proyek) + " -Distro " + Q(cfg.Distro) + " -TungguDetik " + cfg.TungguDetik;
            if (!cfg.VoiceGpu) a += " -TanpaGPU";
            return a;
        }

        string LatestBackupName()
        {
            try
            {
                if (string.IsNullOrEmpty(cfg.Proyek)) return null;
                string root = Path.Combine(cfg.Proyek, "_cadangan");
                if (!Directory.Exists(root)) return null;
                string best = null;
                foreach (string d in Directory.GetDirectories(root))
                {
                    string n = Path.GetFileName(d);
                    if (n.Length < 15 || !Directory.Exists(Path.Combine(d, "proyek"))) continue;
                    if (best == null || string.CompareOrdinal(n, best) > 0) best = n;
                }
                return best;
            }
            catch { return null; }
        }

        void RunBackup()
        {
            if (busy || !Ready()) return;
            Run("Cadangkan proyek", "iris-backup.ps1", BackupArgs("cadangkan") + " -Label manual", null);
        }

        void RunBackupRestore()
        {
            if (busy || !Ready()) return;
            string last = LatestBackupName();
            if (last == null) { Log("Belum ada cadangan proyek."); return; }
            string msg = "Berkas proyek dan .env akan dikembalikan dari cadangan " + last + ".\r\n\r\n"
                + "Keadaan sekarang dicadangkan dulu (label sebelum-pulih), jadi pemulihan ini bisa dibatalkan. "
                + "server.py dan overlay dimatikan sebentar lalu dinyalakan lagi. Berkas yang dibuat sesudah cadangan itu tidak dihapus.\r\n\r\nLanjutkan?";
            if (MessageBox.Show(this, msg, "Pulihkan cadangan proyek", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            Run("Pulihkan cadangan proyek", "iris-backup.ps1", BackupArgs("pulihkan") + " -Cadangan " + last, null);
        }

        // Snapshot "pip freeze" yang dibuat iris-update.ps1 sebelum update server.py (satu generasi).
        static string PipSnap()
        {
            return Path.Combine(Path.GetDirectoryName(Res.ScriptDir()), "pip-pre-update.txt");
        }

        // Snapshot package.json yang dibuat iris-update.ps1 sebelum update overlay (satu generasi; folder overlay-pre-update).
        static string OverlaySnap()
        {
            return Path.Combine(Path.Combine(Path.GetDirectoryName(Res.ScriptDir()), "overlay-pre-update"), "package.json");
        }

        void RunOverlayRollback()
        {
            if (busy || !Ready()) return;
            string msg = "package.json dan package-lock.json overlay akan dikembalikan ke keadaan sebelum update overlay yang terakhir, lalu npm install memasang ulang paketnya.\r\n\r\n"
                + "Overlay ditutup sebentar (dan dibuka lagi bila tadi hidup). Bila Electron ikut turun versi, biner-nya diunduh ulang (ratusan MB). Lanjutkan?";
            if (MessageBox.Show(this, msg, "Pulihkan paket overlay", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            Run("Pulihkan paket overlay", "iris-update.ps1", UpdArgs("pulihkan", "overlay"),
                delegate (int c) { BeginInvoke((Action)delegate { CheckUpdates(false, "overlay"); }); });
        }

        void RunPipRollback()
        {
            if (busy || !Ready()) return;
            string msg = "Paket Python di .venv akan dikembalikan ke daftar versi yang disimpan sebelum update server.py yang terakhir.\r\n\r\n"
                + "server.py dimatikan sebentar. Lanjutkan?";
            if (MessageBox.Show(this, msg, "Pulihkan paket Python", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            Run("Pulihkan paket Python", "iris-update.ps1", UpdArgs("pulihkan", "server"),
                delegate (int c) { BeginInvoke((Action)delegate { CheckUpdates(false, "server"); }); });
        }

        // Cek berkala saat launcher dibiarkan hidup (mis. di tray): paling sering sekali per 4 jam.
        void StartUpdTimer()
        {
            if (updTimer != null) return;
            updTimer = new System.Windows.Forms.Timer();
            updTimer.Interval = 30 * 60 * 1000;
            updTimer.Tick += delegate
            {
                if (!cfg.CekUpdate || busy || bgChecking || !Settings.IsProject(cfg.Proyek)) return;
                if ((DateTime.Now - updChecked).TotalHours < 4) return;
                BackgroundCheck();
            };
            updTimer.Start();
        }

        // Sisa exe lama setelah update launcher (diganti nama jadi .old oleh iris-update.ps1).
        void CleanOldExe()
        {
            try
            {
                string old = Application.ExecutablePath + ".old";
                if (File.Exists(old)) File.Delete(old);
            }
            catch { }
        }

        void AskRestart()
        {
            DialogResult r = MessageBox.Show(this,
                "Iris Launcher sudah diganti ke versi baru. Mulai ulang sekarang?\r\n\r\nLayanan yang sedang hidup tidak dimatikan.",
                "Update launcher", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (r == DialogResult.Yes) RestartSelf(); else CheckUpdates(false);
        }

        void RestartSelf()
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo(AppInfo.Sys32("cmd.exe"), "/c ping -n 3 127.0.0.1 >nul & start \"\" " + Q(Application.ExecutablePath));
                psi.CreateNoWindow = true; psi.UseShellExecute = false;
                Process.Start(psi);
            }
            catch (Exception ex) { Log("[GAGAL] Tidak bisa memulai ulang otomatis: " + ex.Message + ". Buka IrisLauncher.exe sendiri."); return; }
            closeNow = true;
            Close();
        }

        // v121: cadangan mingguan. 30 dtk setelah launcher dibuka, lalu tiap 6 jam: kalau cadangan terbaru di _cadangan lebih dari 7 hari
        // (atau belum ada) dan launcher tidak sedang sibuk, jalankan iris-backup.ps1 (label "otomatis", simpan 5 terakhir).
        void StartAutoBackup()
        {
            abTimer = new System.Windows.Forms.Timer(); abTimer.Interval = 30000;
            abTimer.Tick += delegate { abTimer.Interval = 6 * 3600 * 1000; AutoBackupTick(); };
            abTimer.Start();
        }

        void AutoBackupTick()
        {
            try
            {
                if (!cfg.AutoCadangan || busy || cfg.ProyekDariFolderExe || !Settings.IsProject(cfg.Proyek) || Res.IsMissing("iris-backup.ps1")) return;
                DateTime newest = DateTime.MinValue;
                string dir = Path.Combine(cfg.Proyek, "_cadangan");
                if (Directory.Exists(dir))
                {
                    foreach (string d in Directory.GetDirectories(dir))
                    {
                        string n = Path.GetFileName(d); DateTime t;
                        if (n.Length >= 15 && DateTime.TryParseExact(n.Substring(0, 15), "yyyyMMdd-HHmmss", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out t) && t > newest) newest = t;
                    }
                }
                if ((DateTime.Now - newest).TotalDays < 7) return;
                Log("Cadangan terakhir sudah lebih dari 7 hari (atau belum ada): membuat cadangan otomatis ...");
                Run("Cadangan otomatis", "iris-backup.ps1", "-Aksi cadangkan -Proyek " + Q(cfg.Proyek) + " -Distro " + Q(cfg.Distro) + " -Label otomatis -Simpan 5");
            }
            catch { }
        }

        void DoBackup(string aksi)
        {
            if (busy || !Ready()) return;
            string a = "-Aksi " + aksi + " -Proyek " + Q(cfg.Proyek) + " -Distro " + Q(cfg.Distro);
            if (aksi == "cadangkan") { Run("Cadangkan proyek", "iris-backup.ps1", a + " -Label manual"); return; }
            if (aksi == "daftar") { Run("Daftar cadangan", "iris-backup.ps1", a); return; }
            if (MessageBox.Show(this,
                    "Berkas proyek dan .env akan ditimpa dengan cadangan terakhir. Sebelum itu dibuat cadangan pengaman (label sebelum-pulih) dari keadaan sekarang.\r\n\r\nServer dan overlay dimatikan sebentar lalu dinyalakan lagi. Lanjutkan?",
                    "Pulihkan cadangan", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            Run("Pulihkan cadangan", "iris-backup.ps1", a);
        }

        void DoDoctor()
        {
            if (busy || !Ready()) return;
            Run("Doctor", "iris-doctor.ps1", "-Proyek " + Q(cfg.Proyek) + " -Distro " + Q(cfg.Distro),
                delegate (int c) { try { BeginInvoke((Action)ApplyDoctorBadge); } catch { } });
        }
    }

    static class Program
    {
        // Launcher tidak terbuka tapi overlay minta Keluar: jalankan iris-stop.ps1 tanpa jendela.
        static void HeadlessStop()
        {
            try
            {
                Settings s = Settings.Load();
                if (s.ProyekDariFolderExe || !Settings.IsProject(s.Proyek)) return;   // folder exe yang belum dikonfirmasi tidak dipercaya
                Res.EnsureScripts();
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = AppInfo.PowerShellExe();
                psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File " + AppInfo.Quote(Path.Combine(Res.ScriptDir(), "iris-stop.ps1")) + " " + s.StopArgs();
                psi.UseShellExecute = false; psi.CreateNoWindow = true;
                using (Process p = Process.Start(psi)) { p.WaitForExit(180000); }
            }
            catch { }
        }

        internal static readonly string[] PresetNames = new string[] { "penuh", "chat", "hemat" };

        [STAThread]
        static void Main(string[] args)
        {
            string preset = null;
            int at = args == null ? -1 : Array.IndexOf(args, "--start");
            if (at >= 0)
            {
                string v = at + 1 < args.Length ? args[at + 1].ToLowerInvariant() : "";
                if (Array.IndexOf(PresetNames, v) < 0)
                {
                    MessageBox.Show("Pakai: IrisLauncher.exe --start penuh | chat | hemat", "Iris Launcher");
                    return;
                }
                preset = v;
            }
            bool stopAll = args != null && Array.IndexOf(args, "--stop-all") >= 0;
            bool startTray = args != null && Array.IndexOf(args, "--tray") >= 0;
            bool created;
            using (Mutex m = new Mutex(true, "IrisLauncher.SingleInstance", out created))
            {
                if (!created)
                {
                    if (stopAll)
                    {
                        try { using (EventWaitHandle ev = EventWaitHandle.OpenExisting("IrisLauncher.StopAll")) { ev.Set(); } } catch { }
                        return;
                    }
                    if (preset != null)
                    {
                        try { using (EventWaitHandle ev = EventWaitHandle.OpenExisting("IrisLauncher.Start." + preset)) { ev.Set(); return; } } catch { }
                        MessageBox.Show("Launcher yang terbuka belum bisa menerima perintah start. Tutup dulu (versi lama?) atau coba lagi.", "Iris Launcher");
                        return;
                    }
                    if (startTray) return;   // Windows Startup saat launcher sudah jalan: diam saja
                    try { using (EventWaitHandle ev = EventWaitHandle.OpenExisting("IrisLauncher.Show")) { ev.Set(); return; } } catch { }
                    MessageBox.Show("Iris Launcher sudah terbuka.", "Iris Launcher");
                    return;
                }
                if (stopAll) { HeadlessStop(); return; }
                ServicePointManager.DefaultConnectionLimit = 16;   // probe status berjalan paralel tiap beberapa detik
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new MainForm(startTray, preset));
            }
        }
    }
}
