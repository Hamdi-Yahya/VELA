import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Compass, FileSpreadsheet } from 'lucide-react';
import { workspacePath, workspacePreviewPath } from '../config/site.config';
import { ThemeToggle } from './ThemeToggle';

export function Brand() {
  return (
    <Link to="/" className="site-brand" aria-label="VELA beranda">
      <img src="/vela-mark.png" width="30" height="30" alt="" />
      <span>vela</span>
    </Link>
  );
}

export function SiteHeader({ isTeam }: { isTeam: boolean }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const query = window.matchMedia('(min-width: 901px)');
    const onResize = () => {
      if (query.matches) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    query.addEventListener('change', onResize);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener('keydown', onKey);
      query.removeEventListener('change', onResize);
    };
  }, [open]);

  const links = [
    { to: '/#features', label: 'Fitur' },
    { to: '/#preview', label: 'Pratinjau' },
    { to: '/#addons', label: 'Ekosistem' },
    { to: '/#access', label: 'Akses' },
    { to: '/#faq', label: 'FAQ' },
  ];

  return (
    <header className="site-header">
      <div className="site-nav site-container">
        <Brand />
        <nav className="desktop-links" aria-label="Navigasi utama VELA">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              aria-current={isTeam && link.to === '/tim' ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="nav-actions">
          <Link
            className="nav-web-link"
            to={workspacePreviewPath}
            aria-label="Muat data contoh di VELA Web"
            title="Muat dataset contoh langsung di browser"
          >
            <FileSpreadsheet size={14} strokeWidth={1.6} />
            <span>Muat Data Contoh</span>
          </Link>
          <ThemeToggle />
          <Link to={workspacePath} className="button primary nav-download">
            <Compass size={15} strokeWidth={1.7} />
            <span>Buka Workspace VELA</span>
          </Link>
          <button
            ref={toggleRef}
            type="button"
            className="icon-button mobile-toggle"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>

        {open && (
          <nav
            className="mobile-navigation"
            id="mobile-navigation"
            aria-label="Navigasi seluler VELA"
          >
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                aria-current={isTeam && link.to === '/tim' ? 'page' : undefined}
              >
                {link.label}
                <ArrowUpRight size={17} />
              </Link>
            ))}
            <Link to={workspacePreviewPath} onClick={() => setOpen(false)}>
              <span>Muat Data Contoh</span>
              <ArrowUpRight size={17} />
            </Link>
            <Link to={workspacePath} onClick={() => setOpen(false)}>
              Buka Workspace VELA
              <Compass size={17} />
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-bottom">
      <div className="site-container">
        <div className="footer-main">
          <div>
            <Brand />
            <p>
              Visual Exploration &amp; Literature Assistant.
              <br />
              Ruang kerja riset presisi untuk data empiris dan navigasi literatur ilmiah.
            </p>
          </div>
          <div className="footer-link-group">
            <span>Platform</span>
            <Link to="/#features">Fitur &amp; Modul VELA</Link>
            <Link to={workspacePath}>
              Buka Workspace VELA
            </Link>
            <Link to={workspacePreviewPath}>Muat Data Contoh</Link>
            <Link to="/#addons">Ekosistem &amp; Plugin</Link>
            <Link to="/#requirements">Spesifikasi sistem</Link>
          </div>
          <div className="footer-link-group">
            <span>Tentang VELA</span>
            <Link to="/tentang">Filosofi &amp; glosarium VELA</Link>
            <Link to="/pengaturan">Pengaturan &amp; aksesibilitas</Link>
          </div>
          <div className="footer-link-group">
            <span>Informasi</span>
            <Link to="/#access">Akses VELA Web</Link>
            <Link to="/#requirements">Spesifikasi sistem</Link>
            <Link to="/#faq">FAQ &amp; privasi</Link>
          </div>
        </div>
        <div className="footer-baseline">
          <span>© 2026 Metriks Studio</span>
          <span>VELA Dual-Compass Research Observatory</span>
          <a href="#hero">Kembali ke atas ↑</a>
        </div>
      </div>
    </footer>
  );
}
