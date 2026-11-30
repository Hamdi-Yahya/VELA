import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Compass, Sparkles } from 'lucide-react';
import { workspacePath, workspacePreviewPath, platformMeta } from '../config/site.config';
import { ThemeToggle } from './ThemeToggle';

export function Brand() {
  return (
    <Link to="/" className="site-brand" aria-label="VELA beranda">
      <img src="/vela-mark.png" width="30" height="30" alt="" />
      <span>
        vela
        <span className="brand-compass-dots" aria-hidden="true">
          <i className="dot-empiris" />
          <i className="dot-literatur" />
        </span>
      </span>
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
    { to: '/#github', label: 'Repositori' },
    { to: '/tim', label: 'Tim Pengembang' },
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
            aria-label="Coba mode pratinjau VELA Web dengan data contoh"
            title="Coba VELA langsung dengan dataset contoh"
          >
            <Sparkles size={14} />
            <span>Demo Data</span>
            <span className="badge-beta">Live</span>
          </Link>
          <ThemeToggle />
          <Link to={workspacePath} className="button primary nav-download">
            <Compass size={15} />
            <span>Buka VELA</span>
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
              <span>Coba Mode Pratinjau VELA</span>
              <span className="badge-beta">Live</span>
              <ArrowUpRight size={17} />
            </Link>
            <Link to="/#installation" onClick={() => setOpen(false)}>
              Panduan instalasi lokal
              <ArrowUpRight size={17} />
            </Link>
            <Link to={workspacePath} onClick={() => setOpen(false)}>
              Buka Workspace VELA Web
              <Compass size={17} />
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

export function SiteFooter() {
  const location = useLocation();
  const topTarget = location.pathname === '/tim' ? '#main-content' : '/#hero';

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
              Buka VELA Web <span className="badge-beta">{platformMeta.version}</span>
            </Link>
            <Link to={workspacePreviewPath}>Coba Data Pratinjau</Link>
            <Link to="/#addons">Ekosistem &amp; Plugin</Link>
            <Link to="/#requirements">Spesifikasi sistem</Link>
          </div>
          <div className="footer-link-group">
            <span>Di balik VELA</span>
            <Link to="/tim">Tim pengembang</Link>
            <Link to="/#github">Repositori &amp; kode sumber</Link>
            <Link to="/tentang">Filosofi &amp; glosarium VELA</Link>
          </div>
          <div className="footer-link-group">
            <span>Informasi</span>
            <Link to="/#installation">Panduan instalasi lokal</Link>
            <Link to="/#faq">FAQ &amp; privasi</Link>
            <Link to="/#access">Akses Web &amp; Desktop</Link>
          </div>
        </div>
        <div className="footer-baseline">
          <span>© 2026 Metriks Studio</span>
          <span>VELA · Dual-Compass Research Observatory</span>
          {topTarget.startsWith('#') ? (
            <a href={topTarget}>Kembali ke atas ↑</a>
          ) : (
            <Link to={topTarget}>Kembali ke atas ↑</Link>
          )}
        </div>
      </div>
    </footer>
  );
}
