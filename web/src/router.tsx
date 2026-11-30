import { lazy, Suspense } from "react";
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
} from "react-router-dom";
import ProfilingLayout from "./profiling/ProfilingLayout";
import { HomePage } from "./profiling/pages/HomePage";
import AppShell from "./app/AppShell";
import Overview from "./pages/overview/Overview";

// Lazy-load halaman tim & seluruh modul workspace VELA kecuali beranda & Overview
const TeamPage = lazy(() =>
  import("./profiling/pages/TeamPage").then((m) => ({ default: m.TeamPage }))
);
const DatasetSearch = lazy(() => import("./pages/dataset-search/DatasetSearch"));
const Dataset = lazy(() => import("./pages/dataset/Dataset"));
const Analysis = lazy(() => import("./pages/analysis/Analysis"));
const Ml = lazy(() => import("./pages/ml/Ml"));
const Research = lazy(() => import("./pages/research/Research"));
const Report = lazy(() => import("./pages/report/Report"));
const Vision = lazy(() => import("./pages/vision/Vision"));
const Editor = lazy(() => import("./pages/editor/Editor"));
const NodeEditor = lazy(() => import("./pages/node-editor/NodeEditor"));
const TanyaVela = lazy(() => import("./pages/tanya-vela/TanyaVela"));
const Settings = lazy(() => import("./pages/settings/Settings"));
const About = lazy(() => import("./pages/about/About"));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[40vh] text-muted text-sm">
      Memuat halaman…
    </div>
  );
}

export const router = createBrowserRouter([
  // Website Profiling VELA (Beranda & Tim Pengembang)
  {
    path: "/",
    element: <ProfilingLayout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: "tim",
        element: (
          <Suspense fallback={<PageLoader />}>
            <TeamPage />
          </Suspense>
        ),
      },
    ],
  },

  // Workspace VELA Web (seluruh rute ruang kerja tetap utuh & terpadu)
  {
    element: <AppShell />,
    children: [
      { path: "/workspace", element: <Overview /> },
      { path: "/overview", element: <Navigate to="/workspace" replace /> },
      {
        path: "/cari-dataset",
        element: (
          <Suspense fallback={<PageLoader />}>
            <DatasetSearch />
          </Suspense>
        ),
      },
      {
        path: "/dataset",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Dataset />
          </Suspense>
        ),
      },
      {
        path: "/analisis/:tab?",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Analysis />
          </Suspense>
        ),
      },
      {
        path: "/ml",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Ml />
          </Suspense>
        ),
      },
      {
        path: "/riset",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Research />
          </Suspense>
        ),
      },
      {
        // Alias /riset/gap → /riset?tab=gap
        path: "/riset/gap",
        element: <Navigate to="/riset?tab=gap" replace />,
      },
      {
        // Alias /pustaka → /riset agar tidak mental
        path: "/pustaka",
        element: <Navigate to="/riset" replace />,
      },
      {
        path: "/laporan",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Report />
          </Suspense>
        ),
      },
      {
        path: "/vision",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Vision />
          </Suspense>
        ),
      },
      {
        path: "/editor",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Editor />
          </Suspense>
        ),
      },
      {
        path: "/node-editor",
        element: (
          <Suspense fallback={<PageLoader />}>
            <NodeEditor />
          </Suspense>
        ),
      },
      {
        path: "/tanya-vela",
        element: (
          <Suspense fallback={<PageLoader />}>
            <TanyaVela />
          </Suspense>
        ),
      },
      {
        path: "/pengaturan",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Settings />
          </Suspense>
        ),
      },
      {
        path: "/tentang",
        element: (
          <Suspense fallback={<PageLoader />}>
            <About />
          </Suspense>
        ),
      },
    ],
  },

  // Fallback ke Beranda Profiling VELA
  { path: "*", element: <Navigate to="/" replace /> },
]);

export default function Router() {
  return <RouterProvider router={router} />;
}
