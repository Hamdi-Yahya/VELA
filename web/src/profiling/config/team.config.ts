import { repositoryUrl } from './site.config';

export const creditSource = `${repositoryUrl}/blob/main/web/src/pages/about/CinematicCreditsModal.tsx`;

export const studioCredits = {
  intro: 'A Metriks Studio Production',
  app: 'VELA',
  tagline: 'Visual Exploration & Literature Assistant',
  team: 'Metriks Studio',
  closing: 'Terima kasih telah menggunakan VELA.',
};

export interface TeamMember {
  name: string;
  role: string;
  initials: string;
  discipline: string;
  photo: string;
  photoPosition?: string;
  jobdesk: string;
}

export const teamMembers: TeamMember[] = [
  {
    name: 'Rohmad Abidin, M.Kom.',
    role: 'Academic Supervisor',
    initials: 'RA',
    discipline: 'Academic',
    photo: '/team/rohmad-abidin.png',
    photoPosition: 'center 18%',
    jobdesk:
      'Bertanggung jawab dalam supervisi akademik, memberikan bimbingan metodologis, ketelitian statistik, serta arahan saintifik dalam perancangan arsitektur dan instrumen riset VELA.',
  },
  {
    name: 'Abdul Muhis',
    role: 'Full Stack Developer',
    initials: 'AM',
    discipline: 'Development',
    photo: '/team/abdul-muhis.jpg',
    photoPosition: 'center 22%',
    jobdesk:
      'Bertanggung jawab dalam rekayasa penuh platform VELA: arsitektur Web React + TypeScript, backend FastAPI, shared Python analyzer & ML Graph Engine, Tanya VELA AI/RAG, serta paritas aplikasi desktop.',
  },
  {
    name: 'Lyra Anindita Ferani',
    role: 'UI/UX Design',
    initials: 'LA',
    discipline: 'Design',
    photo: '/team/lyra-anindita.jpg',
    photoPosition: 'center 10%',
    jobdesk:
      'Bertanggung jawab dalam perancangan antarmuka dan pengalaman pengguna (UI/UX Design), sistem navigasi Dual-Compass VELA, arsitektur informasi, serta keterbacaan alur ruang kerja riset.',
  },
  {
    name: 'Muchammad Soufwan Fauzi',
    role: 'UI/UX Design',
    initials: 'MS',
    discipline: 'Design',
    photo: '/team/muhammad-fauzi.jpg',
    photoPosition: 'center 18%',
    jobdesk:
      'Bertanggung jawab dalam perancangan antarmuka dan pengalaman pengguna (UI/UX Design), sistem komponen visual Node Editor, konsistensi mode gelap & terang, serta detail interaksi VELA.',
  },
  {
    name: 'Ahmad Turmudi',
    role: 'Design & Web Development',
    initials: 'AT',
    discipline: 'Design & Web',
    photo: '/team/ahmad-turmudi.jpg',
    photoPosition: 'center 20%',
    jobdesk:
      'Bertanggung jawab dalam perancangan desain visual antarmuka, pengembangan website profiling resmi, serta pengintegrasian pengalaman web untuk ekosistem VELA.',
  },
  {
    name: 'Muhammad Zaki Musyaffa',
    role: 'Analysis & Design',
    initials: 'MZ',
    discipline: 'Analysis',
    photo: '/team/zaki-musyaffa.jpg',
    photoPosition: 'center 14%',
    jobdesk:
      'Bertanggung jawab dalam analisis desain sistem, pemetaan kebutuhan peneliti, serta evaluasi fungsional alur eksplorasi data dan literatur ilmiah pada platform VELA.',
  },
];

export const specialThanks = 'UIN K.H. Abdurrahman Wahid Pekalongan';
