import React from 'react';

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6" aria-label="Loading dashboard">
    <div className="ml-skeleton h-28 w-full rounded-2xl" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="ml-skeleton h-24 rounded-2xl" />
      ))}
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="ml-skeleton h-56 rounded-2xl" />
      <div className="ml-skeleton h-56 rounded-2xl" />
    </div>
  </div>
);
