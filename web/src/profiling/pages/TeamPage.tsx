import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowRight,
  GitFork as Github,
  Code2,
  PenTool,
  BookOpen,
  Globe,
  Workflow,
  Compass,
} from 'lucide-react';
import {
  creditSource,
  studioCredits,
  teamMembers,
  specialThanks,
  type TeamMember,
} from '../config/team.config';
import { workspacePath } from '../config/site.config';

const roleIcons: Record<string, typeof Code2> = {
  'Academic Supervisor': BookOpen,
  'Full Stack Developer': Code2,
  'UI/UX Design': PenTool,
  'Design & Web Development': Globe,
  'Analysis & Design': Workflow,
};

export function TeamPage() {
  return (
    <>
      <section className="team-intro site-container">
        <Link to="/" className="back-link">
          ← Kembali ke Beranda VELA
        </Link>
        <div className="eyebrow">
          <span className="small-line" />
          {studioCredits.intro}
        </div>
        <h1>
          Rasa ingin tahu.
          <br />
          <span>Kerja bersama.</span>
        </h1>
        <p>
          Metriks Studio merancang dan mengembangkan{' '}
          <strong>
            {studioCredits.app} ({studioCredits.tagline})
          </strong>{' '}
          sebagai observatorium riset Dual-Compass yang menyatukan eksplorasi data empiris, pemodelan machine learning visual, asisten AI/RAG, dan navigasi literatur ilmiah.
        </p>
        <div className="team-intro-bottom">
          <span>Daftar tim pengembang berdasarkan kredit resmi platform VELA</span>
          <div className="team-intro-links">
            <a href={creditSource} target="_blank" rel="noopener noreferrer">
              <span>Sumber kredit resmi VELA</span>
              <ArrowUpRight size={15} />
            </a>
            <Link to="/tentang">
              <span>Filosofi &amp; Kredit Sinematik</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      <section className="site-container team-section" aria-labelledby="team-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Orang di balik observatorium ini</span>
            <h2 id="team-heading">
              Berbeda keahlian.
              <br />
              <span>Satu arah navigasi.</span>
            </h2>
          </div>
          <p>
            Nama, peran, dan kontribusi setiap anggota bersumber langsung dari kredit resmi{' '}
            <strong>VELA</strong> bersama tim <strong>Metriks Studio</strong>.
          </p>
        </div>

        <div className="team-grid">
          {teamMembers.map((member: TeamMember, index: number) => {
            const RoleIcon = roleIcons[member.role] || Code2;
            return (
              <article className="team-card" key={member.name}>
                <div className="member-visual">
                  <div className="member-ambient-graphic" aria-hidden="true">
                    <svg
                      className="member-gyro-canvas"
                      viewBox="0 0 320 320"
                      fill="none"
                    >
                      <circle
                        cx="160"
                        cy="160"
                        r="142"
                        stroke="currentColor"
                        strokeWidth="0.8"
                        strokeDasharray="4 8"
                        className="gyro-ring-cw"
                      />
                      <circle
                        cx="160"
                        cy="160"
                        r="108"
                        stroke="currentColor"
                        strokeWidth="1"
                        strokeDasharray="16 10 4 10"
                        className="gyro-ring-ccw"
                      />
                      <circle
                        cx="160"
                        cy="160"
                        r="74"
                        stroke="currentColor"
                        strokeWidth="0.75"
                        strokeDasharray="3 6"
                        opacity="0.4"
                        className="gyro-ring-cw"
                      />
                      <line
                        x1="160"
                        y1="12"
                        x2="160"
                        y2="308"
                        stroke="currentColor"
                        strokeWidth="0.6"
                        strokeDasharray="4 6"
                        opacity="0.25"
                      />
                      <line
                        x1="12"
                        y1="160"
                        x2="308"
                        y2="160"
                        stroke="currentColor"
                        strokeWidth="0.6"
                        strokeDasharray="4 6"
                        opacity="0.25"
                      />
                      <circle
                        cx="160"
                        cy="52"
                        r="3"
                        fill="currentColor"
                        className="gyro-dot-pulse"
                      />
                      <circle
                        cx="268"
                        cy="160"
                        r="3"
                        fill="currentColor"
                        className="gyro-dot-pulse"
                      />
                    </svg>
                    <div className="member-ambient-glow" />
                  </div>

                  <img
                    src={member.photo}
                    alt={`Foto profil ${member.name}`}
                    className="member-photo"
                    style={
                      member.photoPosition
                        ? { objectPosition: member.photoPosition }
                        : undefined
                    }
                    loading="lazy"
                  />

                  <div className="member-photo-overlay" aria-hidden="true" />
                  <div className="member-scan-beam" aria-hidden="true" />

                  <div className="member-visual-hud">
                    <div className="member-discipline-pill">
                      <span className="member-live-beacon" aria-hidden="true" />
                      <span>{member.discipline}</span>
                    </div>
                    <span className="member-index-tag">0{index + 1}</span>
                  </div>
                </div>

                <div className="member-copy">
                  <div className="member-meta-top">
                    <span className="member-role-badge">
                      <RoleIcon size={13} className="member-role-icon" />
                      <span>{member.role}</span>
                    </span>
                  </div>
                  <h3>{member.name}</h3>
                  <p className="member-jobdesk-text">{member.jobdesk}</p>

                  <div className="member-card-footer">
                    <span className="member-studio-tag">Metriks Studio · VELA</span>
                    <div className="member-wave-bars" aria-hidden="true">
                      <span className="wave-bar bar-1" />
                      <span className="wave-bar bar-2" />
                      <span className="wave-bar bar-3" />
                      <span className="wave-bar bar-4" />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="team-principles site-container">
        <div>
          <span className="eyebrow">Cara kami berkontribusi</span>
          <h2>
            Dari berbagai sudut,
            <br />
            untuk satu ekosistem.
          </h2>
        </div>
        <div className="principle-list">
          <div>
            <Code2 size={22} />
            <h3>Engineering</h3>
            <p>
              Menyatukan mesin analisis Python, API FastAPI, frontend React 19, runtime Pyodide, dan paritas desktop PySide6 secara konsisten.
            </p>
          </div>
          <div>
            <PenTool size={22} />
            <h3>Design</h3>
            <p>
              Merancang pengalaman Dual-Compass (Empiris &amp; Literatur) yang presisi, aksesibel (Hover TTS &amp; UI Scale), dan jernih di mode terang maupun gelap.
            </p>
          </div>
          <div>
            <BookOpen size={22} />
            <h3>Research</h3>
            <p>
              Menjaga ketelitian metodologi statistik, verifikasi akreditasi SINTA/Scopus, pemetaan Research Gap, serta standar pelaporan ilmiah.
            </p>
          </div>
        </div>
      </section>

      <section className="thanks-section site-container">
        <span className="eyebrow">Special thanks</span>
        <h2>{specialThanks}</h2>
        <p>
          Atas dukungan lingkungan akademik, bimbingan, dan ruang kolaborasi dalam pengembangan ekosistem riset VELA.
        </p>
      </section>

      <section className="site-container">
        <div className="team-invitation">
          <div>
            <span className="eyebrow">Jelajahi &amp; ikut berkontribusi</span>
            <h2>
              Ide bagus bisa
              <br />
              datang dari siapa saja.
            </h2>
            <p>
              Masuk langsung ke ruang kerja VELA Web, pelajari kode sumber terbuka di GitHub, atau tinjau kembali ikhtisar fitur observatorium riset kami.
            </p>
          </div>
          <div className="team-invitation-actions">
            <Link className="button primary" to={workspacePath}>
              <Compass size={17} />
              <span>Buka Workspace VELA</span>
              <ArrowRight size={16} />
            </Link>
            <Link className="button secondary" to="/#github">
              <Github size={17} />
              <span>Repositori VELA</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
