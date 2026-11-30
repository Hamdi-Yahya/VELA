/**
 * VELA Profiling Product & Ecosystem Data Types
 */

export type CompassScope = 'empiris' | 'literatur' | 'utama';

export interface ProductInfo {
  name: string;
  fullName: string;
  tagline: string;
  shortDescription: string;
  fullDescription: string;
  version: string;
  developer: {
    name: string;
    copyrightYear: number;
  };
  license: {
    name: string;
    isFree: boolean;
  };
  links: {
    privacyPolicy: string;
    repositoryUrl: string;
    releasesUrl: string;
    issuesUrl: string;
  };
}

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  shortSummary?: string;
  benefitBadge?: string;
  compass: CompassScope;
  executionScope:
    | 'Browser (Lokal)'
    | 'Hybrid (Browser + FastAPI)'
    | 'Online (API Publik)'
    | 'Desktop & Web (Paritas Penuh)';
  routeTo?: string;
  icon:
    | 'zap'
    | 'shield'
    | 'layers'
    | 'cpu'
    | 'sparkles'
    | 'sliders'
    | 'check-circle'
    | 'database'
    | 'search'
    | 'book-open'
    | 'file-text'
    | 'bar-chart'
    | 'globe'
    | 'eye'
    | 'code'
    | 'compass';
  capabilities?: string[];
}

export interface ProductPreviewImage {
  id: string;
  title: string;
  caption: string;
  aspectRatio: string;
  badge?: string;
  imageSrc: string;
  tag: string;
  compass: CompassScope;
  routeTo: string;
  details: string[];
}

export interface SystemRequirementCard {
  id: string;
  category: string;
  headline: string;
  detail: string;
  icon: 'globe' | 'cpu' | 'layers' | 'hard-drive';
}

export interface InstallationGuideTab {
  id: 'web-stack' | 'desktop';
  label: string;
  steps: {
    step: number;
    title: string;
    description: string;
    codeSnippet?: string;
    extraSnippet?: {
      label: string;
      code: string;
    };
  }[];
  firstRunTip: string;
  troubleshootingTip: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: 'general' | 'installation' | 'support';
}

export interface ProductConfig {
  product: ProductInfo;
  features: FeatureItem[];
  previews: ProductPreviewImage[];
  systemRequirements: SystemRequirementCard[];
  installationGuides: InstallationGuideTab[];
  faqList: FaqItem[];
}
