import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SiteHeader, SiteFooter } from './components/SiteChrome';
import { useSiteMotion } from './components/useSiteMotion';
import './styles/profiling.css';

/** Shell terpadu Website Profiling VELA untuk rute `/` dan `/tim` */
export default function ProfilingLayout() {
  const location = useLocation();
  const isTeam = location.pathname === '/tim';

  useSiteMotion(location.pathname);

  useEffect(() => {
    document.title = isTeam
      ? 'Tim Pengembang | VELA · Metriks Studio'
      : 'VELA · Visual Exploration & Literature Assistant | Metriks Studio';

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        isTeam
          ? 'Kenali tim Metriks Studio di balik VELA (Visual Exploration & Literature Assistant). Daftar peran dan kontribusi bersumber dari kredit resmi platform.'
          : 'VELA (Visual Exploration & Literature Assistant): ruang kerja riset Dual-Compass untuk eksplorasi dataset empiris, 4 pilar analisis, Visual Node Editor ML, Vision Intelligence, Tanya VELA AI/RAG, dan verifikasi literatur SINTA/Scopus.'
      );
    }
  }, [isTeam]);

  // Smooth scroll saat berpindah ke anchor hash (#features, #preview, dll.) atau reset ke atas saat ganti rute
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace(/^#/, '');
      const timer = window.setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 40);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  return (
    <div className="vela-site">
      <a className="skip-link" href="#main-content">
        Langsung ke konten
      </a>
      <SiteHeader isTeam={isTeam} />
      <main id="main-content">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
