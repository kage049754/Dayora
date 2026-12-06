import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import RootLayout from './RootLayout';

const lazyScreen = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
});

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, lazy: lazyScreen(() => import('@/features/dashboard/pages/DashboardScreen')) },
      { path: 'wallet', lazy: lazyScreen(() => import('@/features/wallet/pages/WalletScreen')) },
      { path: 'savings', element: <Navigate to="/wallet" replace /> },
      { path: 'tasks', lazy: lazyScreen(() => import('@/features/tasks/pages/TasksScreen')) },
      { path: 'schedule', lazy: lazyScreen(() => import('@/features/schedule/pages/ScheduleScreen')) },
      { path: 'schedule/classes', lazy: lazyScreen(() => import('@/features/schedule/pages/ClassScheduleScreen')) },
      { path: 'schedule/pictures', lazy: lazyScreen(() => import('@/features/schedule/pages/SavedTimetablePicturesScreen')) },
      { path: 'schedule/pictures/add', lazy: lazyScreen(() => import('@/features/schedule/pages/AddTimetablePictureScreen')) },
      { path: 'schedule/pictures/preview', lazy: lazyScreen(() => import('@/features/schedule/pages/TimetablePicturePreviewScreen')) },
      { path: 'schedule/pictures/:id', lazy: lazyScreen(() => import('@/features/schedule/pages/FullTimetablePictureScreen')) },
      { path: 'schedule/pictures/scan', lazy: lazyScreen(() => import('@/features/schedule/pages/SelectTimetableScanPictureScreen')) },
      { path: 'schedule/scanning/:imageId', lazy: lazyScreen(() => import('@/features/schedule/pages/TimetableScanningScreen')) },
      { path: 'schedule/scans/:scanId', lazy: lazyScreen(() => import('@/features/schedule/pages/TimetableScanReviewScreen')) },
      { path: 'profile', lazy: lazyScreen(() => import('@/features/profile/pages/ProfileScreen')) },
      { path: 'settings', lazy: lazyScreen(() => import('@/features/profile/pages/SettingsScreen')) },
      { path: 'theme', lazy: lazyScreen(() => import('@/features/theme/pages/ThemeScreen')) },
    ],
  },
]);

export default router;
