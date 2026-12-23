import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useItems } from '../context/ItemsContext';
import ImageUploader from '../components/ImageUploader';
import { readValue, removeValue, writeValue } from '../utils/storage';

function formatDate(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function Dashboard() {
  const { user } = useAuth();
  const {
    items,
    ready,
    itemsByOwner,
    messagesForItem,
    fetchMessagesForItem,
  } = useItems();
  const [filter, setFilter] = useState('active');
  const profileStorageKey = user?.id ? `profile-image:${user.id}` : null;
  const [profileImage, setProfileImage] = useState(() =>
    profileStorageKey ? readValue(profileStorageKey, '') : ''
  );
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    setProfileImage(profileStorageKey ? readValue(profileStorageKey, '') : '');
    setProfileError('');
  }, [profileStorageKey]);

  function updateProfileImage(image) {
    if (!profileStorageKey) return;

    setProfileError('');
    if (!image) {
      removeValue(profileStorageKey);
      setProfileImage('');
      return;
    }

    if (writeValue(profileStorageKey, image)) {
      setProfileImage(image);
    } else {
      setProfileError('Your photo could not be saved locally. Try a smaller image.');
    }
  }

  const myItems = useMemo(
    () =>
      itemsByOwner(user?.id)
        .slice()
        .sort(
          (a, b) =>
            new Date(b.createdAt || b.date) -
            new Date(a.createdAt || a.date)
        ),
    [itemsByOwner, items, user?.id]
  );

  useEffect(() => {
    if (!ready || !myItems.length) return;

    Promise.allSettled(
      myItems.map((item) => fetchMessagesForItem(item.id))
    );
  }, [ready, myItems, fetchMessagesForItem]);

  const active = myItems.filter((item) => item.status !== 'resolved');
  const resolved = myItems.filter((item) => item.status === 'resolved');
  const totalMessages = myItems.reduce(
    (sum, item) => sum + messagesForItem(item.id).length,
    0
  );

  const visibleItems =
    filter === 'active'
      ? active
      : filter === 'resolved'
        ? resolved
        : myItems;

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';

  return (
    <div className="dashboard-page">
      <div className="container">
        <header className="dashboard-heading">
          <div>
            <p className="dashboard-eyebrow">My dashboard</p>
            <h1>Welcome back, {firstName}</h1>
            <p>Manage your notices and keep track of community responses.</p>
          </div>
          <Link to="/post" className="btn btn-primary dashboard-create">
            + Post a notice
          </Link>
        </header>

        <section className="dashboard-summary" aria-label="Account summary">
          <div className="summary-card">
            <span className="summary-icon summary-icon-teal" aria-hidden="true">●</span>
            <div>
              <strong>{active.length}</strong>
              <span>Active notices</span>
            </div>
          </div>
          <div className="summary-card">
            <span className="summary-icon summary-icon-amber" aria-hidden="true">✓</span>
            <div>
              <strong>{resolved.length}</strong>
              <span>Resolved notices</span>
            </div>
          </div>
          <div className="summary-card">
            <span className="summary-icon summary-icon-rust" aria-hidden="true">✉</span>
            <div>
              <strong>{totalMessages}</strong>
              <span>Messages received</span>
            </div>
          </div>
          <div className="summary-profile">
            <ProfileAvatar image={profileImage} name={firstName} />
            <div>
              <strong>{user?.name || 'User'}</strong>
              <span>{user?.email}</span>
            </div>
          </div>
        </section>

        <section className="profile-photo-panel" aria-labelledby="profile-photo-title">
          <div>
            <h2 id="profile-photo-title">Profile photo</h2>
            <p>This photo is stored only in this browser and appears on your dashboard notices.</p>
            {profileError && <p className="profile-photo-error" role="alert">{profileError}</p>}
          </div>
          <ImageUploader
            value={profileImage}
            onChange={updateProfileImage}
            maxFileSize={1024 * 1024}
            addLabel="Add profile photo"
            removeLabel="Remove profile photo"
          />
        </section>

        <section className="dashboard-content">
          <div className="dashboard-toolbar">
            <div>
              <h2>Your notices</h2>
              <p>{myItems.length} notice{myItems.length === 1 ? '' : 's'} in total</p>
            </div>
            <div className="dashboard-tabs" role="tablist" aria-label="Notice status">
              {[
                ['active', 'Active', active.length],
                ['resolved', 'Resolved', resolved.length],
                ['all', 'All', myItems.length],
              ].map(([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  className={filter === value ? 'active' : ''}
                  onClick={() => setFilter(value)}
                >
                  {label} <span>{count}</span>
                </button>
              ))}
            </div>
          </div>

          {!ready ? (
            <div className="dashboard-empty">
              <p>Loading your notices...</p>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="dashboard-empty">
              <div className="empty-icon" aria-hidden="true">◎</div>
              <h3>
                {myItems.length === 0
                  ? 'No notices posted yet'
                  : `No ${filter === 'all' ? '' : filter} notices`}
              </h3>
              <p>
                {myItems.length === 0
                  ? 'Post a notice to let the community know what you lost or found.'
                  : 'Choose another status or post a new notice.'}
              </p>
              {myItems.length === 0 && (
                <Link to="/post" className="btn btn-primary">
                  Post your first notice
                </Link>
              )}
            </div>
          ) : (
            <div className="dashboard-notices">
              {visibleItems.map((item) => (
                <DashboardNotice
                  key={item.id}
                  item={item}
                  messageCount={messagesForItem(item.id).length}
                  profileImage={profileImage}
                  ownerName={user?.name || 'User'}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <style>{`
        .dashboard-page { padding: 44px 24px 80px; }
        .dashboard-heading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 28px;
        }
        .dashboard-heading h1 { margin-bottom: 6px; font-size: clamp(2rem, 4vw, 3rem); }
        .dashboard-heading p:last-child { margin: 0; color: var(--ink-soft); }
        .dashboard-eyebrow {
          margin: 0 0 6px;
          color: var(--teal);
          font-size: 0.78rem;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }
        .dashboard-create { white-space: nowrap; }

        .dashboard-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(150px, 1fr)) minmax(220px, 1.4fr);
          border: 1px solid var(--line);
          border-radius: var(--radius-m);
          background: var(--card);
          margin-bottom: 34px;
          overflow: hidden;
        }
        .summary-card, .summary-profile {
          min-height: 104px;
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 20px;
          border-right: 1px solid var(--line);
        }
        .summary-profile { border-right: 0; background: #f8f5ed; }
        .summary-card div, .summary-profile div:last-child {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .summary-card strong { font-family: var(--font-head); font-size: 1.75rem; line-height: 1; }
        .summary-card span:last-child, .summary-profile span {
          color: var(--ink-soft);
          font-size: 0.8rem;
          margin-top: 5px;
        }
        .summary-profile strong { overflow: hidden; text-overflow: ellipsis; }
        .summary-profile span { overflow: hidden; text-overflow: ellipsis; }
        .summary-icon {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          flex: 0 0 auto;
          font-size: 0.85rem;
        }
        .summary-icon-teal { background: #dfece8; color: var(--teal-dark); }
        .summary-icon-amber { background: #f4e8cf; color: var(--amber-dark); }
        .summary-icon-rust { background: #f3ded8; color: var(--rust-dark); }
        .profile-avatar {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          flex: 0 0 auto;
          background: var(--teal-dark);
          color: white;
          font-family: var(--font-head);
          font-size: 1.2rem;
        }
        .profile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .profile-photo-panel {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          padding: 20px 24px;
          margin-bottom: 34px;
          border: 1px solid var(--line);
          border-radius: var(--radius-m);
          background: var(--card);
        }
        .profile-photo-panel h2 { margin: 0 0 4px; font-size: 1.1rem; }
        .profile-photo-panel p { margin: 0; font-size: 0.84rem; }
        .profile-photo-panel .image-uploader { min-width: 200px; }
        .profile-photo-panel .upload-box { padding: 18px 16px; }
        .profile-photo-error { color: var(--rust-dark); margin-top: 8px !important; }

        .dashboard-content {
          border: 1px solid var(--line);
          border-radius: var(--radius-m);
          background: var(--card);
          overflow: hidden;
        }
        .dashboard-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 20px 24px;
          border-bottom: 1px solid var(--line);
        }
        .dashboard-toolbar h2 { margin: 0 0 2px; font-size: 1.35rem; }
        .dashboard-toolbar p { margin: 0; color: var(--ink-soft); font-size: 0.82rem; }
        .dashboard-tabs { display: flex; gap: 4px; }
        .dashboard-tabs button {
          border: 0;
          background: transparent;
          color: var(--ink-soft);
          border-radius: 999px;
          padding: 8px 11px;
          cursor: pointer;
          font-weight: 700;
          font-size: 0.82rem;
        }
        .dashboard-tabs button.active { background: #dfece8; color: var(--teal-dark); }
        .dashboard-tabs button span {
          display: inline-grid;
          place-items: center;
          min-width: 20px;
          height: 20px;
          margin-left: 3px;
          border-radius: 10px;
          background: rgba(33,48,58,0.08);
          font-size: 0.72rem;
        }
        .dashboard-notices { padding: 8px 24px 24px; }
        .dashboard-empty { text-align: center; padding: 64px 24px; }
        .dashboard-empty h3 { margin: 8px 0 6px; }
        .dashboard-empty p { color: var(--ink-soft); margin: 0 0 18px; }
        .empty-icon {
          width: 54px;
          height: 54px;
          display: grid;
          place-items: center;
          margin: 0 auto;
          border-radius: 50%;
          background: #ece6d8;
          color: var(--ink-soft);
          font-size: 1.6rem;
        }
        .dashboard-notice {
          display: grid;
          grid-template-columns: 92px minmax(0, 1fr) auto;
          align-items: center;
          gap: 18px;
          padding: 16px 0;
          border-bottom: 1px solid var(--line);
        }
        .dashboard-notice:last-child { border-bottom: 0; }
        .dashboard-notice-image {
          width: 92px;
          height: 72px;
          border-radius: var(--radius-s);
          overflow: hidden;
          background: #ece6d8;
          display: grid;
          place-items: center;
          color: var(--ink-faint);
          font-family: var(--font-head);
          font-size: 1.8rem;
        }
        .dashboard-notice-image img { width: 100%; height: 100%; object-fit: contain; background: #ece6d8; }
        .dashboard-notice-main { min-width: 0; }
        .dashboard-notice-title {
          color: var(--ink);
          font-family: var(--font-head);
          font-weight: 700;
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .dashboard-notice-title:hover { color: var(--teal-dark); }
        .dashboard-notice-owner {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 7px;
          color: var(--ink-soft);
          font-size: 0.78rem;
        }
        .notice-avatar { width: 24px; height: 24px; font-family: var(--font-body); font-size: 0.7rem; }
        .dashboard-notice-meta {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          color: var(--ink-soft);
          font-size: 0.78rem;
          margin-top: 5px;
        }
        .dashboard-notice-status {
          display: inline-flex;
          align-items: center;
          width: fit-content;
          margin-top: 8px;
          padding: 3px 8px;
          border-radius: 999px;
          background: #dfece8;
          color: var(--teal-dark);
          font-size: 0.72rem;
          font-weight: 800;
        }
        .dashboard-notice-status.resolved { background: #f2efe6; color: var(--ink-soft); }
        .dashboard-notice-actions { display: flex; gap: 8px; }

        @media (max-width: 900px) {
          .dashboard-summary { grid-template-columns: repeat(3, 1fr); }
          .summary-profile { grid-column: 1 / -1; border-top: 1px solid var(--line); }
          .summary-card:nth-child(3) { border-right: 0; }
        }
        @media (max-width: 680px) {
          .dashboard-page { padding: 32px 16px 64px; }
          .dashboard-heading { align-items: flex-start; flex-direction: column; }
          .dashboard-summary { grid-template-columns: 1fr; }
          .summary-card { border-right: 0; border-bottom: 1px solid var(--line); min-height: 84px; }
          .summary-card:nth-child(3) { border-bottom: 0; }
          .summary-profile { grid-column: auto; }
          .profile-photo-panel { align-items: flex-start; flex-direction: column; }
          .profile-photo-panel .image-uploader { width: 100%; }
          .dashboard-toolbar { align-items: flex-start; flex-direction: column; }
          .dashboard-tabs { width: 100%; }
          .dashboard-tabs button { flex: 1; }
          .dashboard-notice { grid-template-columns: 72px minmax(0, 1fr); }
          .dashboard-notice-image { width: 72px; height: 64px; }
          .dashboard-notice-actions { grid-column: 1 / -1; }
        }
      `}</style>
    </div>
  );
}

function ProfileAvatar({ image, name, className = '' }) {
  return (
    <div className={`profile-avatar ${className}`} aria-label={`${name}'s profile photo`}>
      {image ? <img src={image} alt="" /> : name.charAt(0).toUpperCase()}
    </div>
  );
}

function DashboardNotice({ item, messageCount, profileImage, ownerName }) {
  const resolved = item.status === 'resolved';

  return (
    <article className="dashboard-notice">
      <Link
        to={`/item/${item.id}`}
        className="dashboard-notice-image"
        aria-label={`View ${item.title}`}
      >
        {item.image ? (
          <img src={item.image} alt="" />
        ) : (
          item.category?.charAt(0) || '?'
        )}
      </Link>
      <div className="dashboard-notice-main">
        <Link to={`/item/${item.id}`} className="dashboard-notice-title">
          {item.title}
        </Link>
        <div className="dashboard-notice-owner">
          <ProfileAvatar image={profileImage} name={ownerName} className="notice-avatar" />
          <span>Posted by {ownerName}</span>
        </div>
        <div className="dashboard-notice-meta">
          <span>{item.category}</span>
          <span>·</span>
          <span>{item.location}</span>
          <span>·</span>
          <span>{formatDate(item.date || item.createdAt)}</span>
          {messageCount > 0 && (
            <>
              <span>·</span>
              <span>{messageCount} message{messageCount === 1 ? '' : 's'}</span>
            </>
          )}
        </div>
        <span className={`dashboard-notice-status ${resolved ? 'resolved' : ''}`}>
          {resolved ? 'Resolved' : 'Active'}
        </span>
      </div>
      <div className="dashboard-notice-actions">
        <Link
          to={`/post?edit=${encodeURIComponent(item.id)}`}
          className="btn btn-outline btn-sm"
        >
          Edit
        </Link>
        <Link
          to={`/item/${item.id}`}
          className="btn btn-primary btn-sm"
        >
          View
        </Link>
      </div>
    </article>
  );
}
