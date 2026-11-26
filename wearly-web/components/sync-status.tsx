'use client';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useWearly } from './app-provider';
import { OutfitReminders } from './outfit-reminders';

export function SyncStatus() {
  const {
    authMode,
    syncStatus,
    syncMessage,
    retrySync,
    loadCloudCopy,
    exportBackup,
  } = useWearly();
  const [error, setError] = useState('');
  return (
    <>
      <div className={`sync-strip sync-${syncStatus}`} role="status">
        {syncStatus === 'synced' ? <Cloud size={17} /> : <CloudOff size={17} />}
        <span>
          {authMode === 'local'
            ? 'Local demo · Stored on this browser, not in the cloud'
            : syncStatus === 'synced'
              ? 'Private wardrobe · Cloud up to date'
              : syncStatus === 'syncing'
                ? 'Saving your changes…'
                : syncMessage || 'Offline · Changes stay on this device'}
        </span>
        {!['local', 'synced', 'syncing', 'conflict'].includes(syncStatus) && (
          <button onClick={retrySync}>
            <RefreshCw size={14} /> Retry
          </button>
        )}
        {['conflict', 'error'].includes(syncStatus) && (
          <button onClick={exportBackup}>Export local backup</button>
        )}
        {syncStatus === 'conflict' && (
          <button
            onClick={async () => {
              if (
                !confirm(
                  'Replace this device’s wardrobe with the cloud copy? Export a local backup first to keep both.',
                )
              )
                return;
              try {
                await loadCloudCopy();
              } catch (cause) {
                setError(String(cause));
              }
            }}
          >
            Load cloud copy
          </button>
        )}
        {error && <span>{error}</span>}
      </div>
      <OutfitReminders />
    </>
  );
}
