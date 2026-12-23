
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { useItems } from '../context/ItemsContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ProfileAvatar from '../components/ProfileAvatar';
import { isValidContact } from '../utils/validation';

function formatDate(iso) {
  if (!iso) return 'Date unavailable';

  return new Date(iso).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function ItemDetail() {
  const { id } = useParams();

  const {
    getItem,
    deleteItem,
    markResolved,
    reopenItem,
    addMessage,
    messagesForItem,
    fetchMessagesForItem,
  } = useItems();

  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const item = getItem(id);

  const [messageText, setMessageText] = useState('');
  const [guestName, setGuestName] = useState(user?.name || '');
  const [guestContact, setGuestContact] = useState(user?.email || '');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const isOwner = Boolean(
    item && user && String(user.id) === String(item.ownerId)
  );

  const isResolved = item?.status === 'resolved';

  const thread = item && user
    ? messagesForItem(item.id)
    : [];

  // Owners see their inbox; signed-in contacts see only their own thread.
  useEffect(() => {
    if (!item || !user) {
      setLoadingMessages(false);
      return;
    }

    let active = true;

    async function loadMessages() {
      setLoadingMessages(true);

      try {
        await fetchMessagesForItem(item.id);
      } catch (error) {
        console.error('Unable to load messages:', error);

        if (active) {
          showToast(
            error.response?.data?.message ||
              'Unable to load messages. Please try again.',
            'rust'
          );
        }
      } finally {
        if (active) {
          setLoadingMessages(false);
        }
      }
    }

    loadMessages();

    return () => {
      active = false;
    };
  }, [item?.id, user?.id, fetchMessagesForItem]);

  // Send message to Spring Boot; backend saves it in PostgreSQL.
  async function handleSendMessage(e) {
    e.preventDefault();

    if (sending || isResolved) return;

    if (
      !messageText.trim() ||
      !guestName.trim() ||
      !guestContact.trim()
    ) {
      showToast('Please fill in all message fields.', 'rust');
      return;
    }

    if (!isValidContact(guestContact)) {
      showToast('Enter a valid email address or phone number.', 'rust');
      return;
    }

    setSending(true);

    try {
      await addMessage({
        itemId: item.id,
        fromName: guestName.trim(),
        fromContact: guestContact.trim(),
        text: messageText.trim(),
      });

      setSent(true);
      setMessageText('');

      if (user) await fetchMessagesForItem(item.id);

      showToast(
        'Message sent to the person who posted this notice.',
        'teal'
      );
    } catch (error) {
      console.error('Message sending failed:', error);

      showToast(
        error.response?.data?.message ||
          'Unable to send message. Please try again.',
        'rust'
      );
    } finally {
      setSending(false);
    }
  }

  async function handleReply(event) {
    event.preventDefault();
    if (!replyTo || !replyText.trim() || replying) return;

    setReplying(true);
    try {
      await addMessage({
        itemId: item.id,
        fromName: user.name,
        fromContact: user.email,
        text: replyText.trim(),
        recipientUserId: replyTo,
      });
      setReplyText('');
      setReplyTo(null);
      await fetchMessagesForItem(item.id);
      showToast('Reply sent.', 'teal');
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to send your reply.', 'rust');
    } finally {
      setReplying(false);
    }
  }

  // Delete notice.
  async function handleDelete() {
    try {
      await deleteItem(item.id);

      showToast('Notice deleted.', 'rust');
      navigate('/dashboard');
    } catch (error) {
      console.error('Delete failed:', error);

      showToast(
        error.response?.data?.message ||
          'Unable to delete notice. Please try again.',
        'rust'
      );
    }
  }

  // Mark resolved or reopen.
  async function handleStatusChange() {
    try {
      if (isResolved) {
        await reopenItem(item.id);
        showToast('Notice reopened.', 'teal');
      } else {
        await markResolved(item.id);
        showToast('Notice marked as resolved.', 'teal');
      }
    } catch (error) {
      console.error('Status update failed:', error);

      showToast(
        error.response?.data?.message ||
          'Unable to update notice status.',
        'rust'
      );
    }
  }

  if (!item) {
    return (
      <div className="container item-detail">
        <h1>Notice not found</h1>
        <p>This notice may have been removed or is not loaded yet.</p>
        <Link to="/browse" className="btn btn-outline">
          Back to browse
        </Link>
      </div>
    );
  }

  const tagClass = isResolved
    ? 'tag-resolved'
    : item.type === 'lost'
      ? 'tag-lost'
      : 'tag-found';

  const tagLabel = isResolved
    ? item.type === 'lost'
      ? 'Reunited'
      : 'Claimed'
    : item.type === 'lost'
      ? 'Lost'
      : 'Found';

  return (
    <div className="container item-detail">
      <Link to="/browse" className="back-link">
        &larr; Back to browse
      </Link>

      <div className="detail-grid">
        <div className="detail-media">
          {item.image ? (
            <img src={item.image} alt={item.title} />
          ) : (
            <div className="detail-media-placeholder">
              {item.category?.charAt(0) || '?'}
            </div>
          )}
        </div>

        <div className="detail-info">
          <span className={`tag ${tagClass}`}>
            <span className="tag-dot" />
            {tagLabel}
          </span>

          <h1>{item.title}</h1>

          <dl className="detail-facts">
            <div>
              <dt>Category</dt>
              <dd>{item.category}</dd>
            </div>

            <div>
              <dt>Location</dt>
              <dd>{item.location}</dd>
            </div>

            <div>
              <dt>{item.type === 'lost' ? 'Date lost' : 'Date found'}</dt>
              <dd>{formatDate(item.date)}</dd>
            </div>

            <div>
              <dt>Posted by</dt>
              <dd className="detail-poster">
                <ProfileAvatar userId={item.ownerId} name={item.ownerName} className="detail-poster-avatar" />
                {item.ownerName || 'Community member'}
              </dd>
            </div>
          </dl>

          <p className="detail-desc">{item.description}</p>

          {isOwner ? (
            <div className="owner-actions">
              <button
                type="button"
                className="btn btn-teal"
                onClick={handleStatusChange}
              >
                {isResolved
                  ? 'Reopen notice'
                  : `Mark as ${item.type === 'lost' ? 'reunited' : 'claimed'}`}
              </button>

              {confirmDelete ? (
                <span className="confirm-row">
                  Delete this notice permanently?

                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleDelete}
                  >
                    Yes, delete
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </button>
              )}
            </div>
          ) : (
            <div className="contact-card">
              <h3>
                {isResolved
                  ? 'This notice has been resolved'
                  : 'Think this is yours, or you know whose it is?'}
              </h3>

              {isResolved ? (
                <p>
                  It is no longer active, but you can still view the details above.
                </p>
              ) : (
                <>
                {sent && (
                  <p className="sent-confirm">
                    Message sent to {item.ownerName}. {user ? 'You can continue the conversation below.' : 'They can reply using the contact details you provided.'}
                  </p>
                )}
                <form onSubmit={handleSendMessage} className="message-form">
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="guestName">Your name</label>
                      <input
                        id="guestName"
                        type="text"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        maxLength={100}
                        required
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="guestContact">Email or phone</label>
                      <input
                        id="guestContact"
                        type="text"
                        inputMode="email"
                        value={guestContact}
                        onChange={(e) => setGuestContact(e.target.value)}
                        maxLength={150}
                        required
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="messageText">Message</label>
                    <textarea
                      id="messageText"
                      placeholder="Describe how you can identify it, or where you saw it..."
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      maxLength={2000}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-amber btn-block"
                    disabled={sending}
                  >
                    {sending ? 'Sending...' : sent ? 'Send another message' : 'Send message'}
                  </button>
                </form>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {user && (isOwner || thread.length > 0) && (
        <div className="thread-section">
          <h2>{isOwner ? `Messages (${thread.length})` : 'Conversation'}</h2>

          {loadingMessages ? (
            <p>Loading messages...</p>
          ) : thread.length === 0 ? (
            <p>No messages received yet.</p>
          ) : (
            <ul className="thread-list">
              {thread.map((message) => (
                <li key={message.id} className="thread-item">
                  <div className="thread-head">
                    <strong>{message.fromName}</strong>

                    <span className="thread-contact">
                      {message.fromContact}
                    </span>

                    <span className="thread-date">
                      {formatDate(message.createdAt)}
                    </span>
                  </div>

                  <p>{message.text}</p>
                  {isOwner && message.fromUserId && String(message.fromUserId) !== String(user.id) && (
                    <button type="button" className="btn btn-outline btn-sm thread-reply" onClick={() => setReplyTo(message.fromUserId)}>
                      Reply
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {isOwner && replyTo && (
            <form className="reply-form" onSubmit={handleReply}>
              <label htmlFor="replyText">Reply to this user</label>
              <textarea id="replyText" value={replyText} onChange={(e) => setReplyText(e.target.value)} maxLength={2000} required />
              <div className="reply-actions">
                <button type="submit" className="btn btn-primary btn-sm" disabled={replying}>{replying ? 'Sending...' : 'Send reply'}</button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setReplyTo(null); setReplyText(''); }}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}

      <style>{`
        .item-detail { padding: 32px 24px 80px; }
        .back-link { display: inline-block; margin-bottom: 24px; font-size: 0.88rem; color: var(--ink-soft); }
        .detail-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
        }
        .detail-media {
          aspect-ratio: 4 / 3;
          background: #ece6d8;
          border-radius: var(--radius-m);
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .detail-media img { width: 100%; height: 100%; object-fit: contain; background: #ece6d8; }
        .detail-media-placeholder { font-family: var(--font-head); font-size: 4rem; color: var(--ink-faint); }
        .detail-info h1 { margin-top: 10px; }
        .detail-facts {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px 20px;
          margin: 20px 0;
          padding: 18px 0;
          border-top: 1px solid var(--line);
          border-bottom: 1px solid var(--line);
        }
        .detail-facts dt { font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ink-faint); margin-bottom: 3px; }
        .detail-facts dd { margin: 0; font-weight: 600; }
        .detail-poster { display: flex; align-items: center; gap: 8px; }
        .detail-poster-avatar {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          overflow: hidden;
          background: var(--teal-dark);
          color: white;
          font-family: var(--font-body);
          font-size: 0.75rem;
        }
        .detail-poster-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .detail-desc { color: var(--ink); }
        .owner-actions { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-top: 18px; }
        .confirm-row { display: flex; gap: 8px; align-items: center; font-size: 0.88rem; color: var(--ink-soft); flex-wrap: wrap; }
        .contact-card {
          margin-top: 24px;
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: var(--radius-m);
          padding: 22px;
        }
        .contact-card h3 { font-size: 1.05rem; margin-bottom: 12px; }
        .sent-confirm { color: var(--teal-dark); margin: 0; }
        .thread-section { margin-top: 56px; max-width: 720px; }
        .thread-list { list-style: none; padding: 0; margin: 18px 0 0; display: flex; flex-direction: column; gap: 14px; }
        .thread-item { border: 1px solid var(--line); border-radius: var(--radius-s); padding: 14px 16px; background: var(--card); }
        .thread-head { display: flex; gap: 10px; align-items: baseline; font-size: 0.82rem; margin-bottom: 6px; flex-wrap: wrap; }
        .thread-contact { color: var(--teal-dark); }
        .thread-date { color: var(--ink-faint); margin-left: auto; }
        .thread-item p { margin: 0; color: var(--ink); }
        .thread-reply { margin-top: 12px; }
        .reply-form { margin-top: 18px; padding: 16px; border: 1px solid var(--line); border-radius: var(--radius-s); background: var(--card); }
        .reply-form label { display: block; font-weight: 600; font-size: 0.88rem; margin-bottom: 6px; }
        .reply-form textarea { width: 100%; min-height: 90px; padding: 10px; border: 1px solid var(--line-strong); border-radius: var(--radius-s); background: var(--card); }
        .reply-actions { display: flex; gap: 8px; margin-top: 10px; }
        @media (max-width: 760px) {
          .detail-grid { grid-template-columns: 1fr; }
          .detail-facts { grid-template-columns: 1fr 1fr; }
        }
      `}</style>
    </div>
  );
}
