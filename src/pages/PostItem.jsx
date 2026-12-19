
import React, { useEffect, useState } from 'react';
import {
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { useItems } from '../context/ItemsContext';
import { useToast } from '../context/ToastContext';
import { CATEGORIES } from '../data/categories';
import ImageUploader from '../components/ImageUploader';
import api from '../utils/api';

const TODAY = new Date().toISOString().slice(0, 10);

function createEmptyForm(type = 'lost') {
  return {
    type,
    title: '',
    category: CATEGORIES[0],
    description: '',
    location: '',
    date: TODAY,
    image: '',
  };
}

export default function PostItem() {
  const { user } = useAuth();
  const { addItem, updateItem, loadItems } = useItems();
  const { showToast } = useToast();

  const navigate = useNavigate();
  const [params] = useSearchParams();

  const editId = params.get('edit');
  const isEditing = Boolean(editId);

  const initialType =
    params.get('type') === 'found' ? 'found' : 'lost';

  const [form, setForm] = useState(() =>
    createEmptyForm(initialType)
  );

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  // Load the existing notice in edit mode.
  useEffect(() => {
    let cancelled = false;

    async function loadNotice() {
      if (!editId) {
        setForm(
          createEmptyForm(
            params.get('type') === 'found'
              ? 'found'
              : 'lost'
          )
        );
        setErrors({});
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrors({});

      try {
        // Load current list first so updateItem can find the item.
        await loadItems();

        const response = await api.get(
          `/api/items/${encodeURIComponent(editId)}`
        );

        const item = response.data;

        if (cancelled) return;

        // Prevent editing another user's notice.
        if (
          String(item.ownerId) !== String(user?.id)
        ) {
          setErrors({
            submit:
              'You can edit only notices posted by your account.',
          });
          return;
        }

        setForm({
          type: String(item.type || 'lost').toLowerCase(),
          title: item.title || '',
          category: item.category || CATEGORIES[0],
          description: item.description || '',
          location: item.location || '',
          date: item.date
            ? String(item.date).slice(0, 10)
            : TODAY,
          image: item.image || '',
        });
      } catch (error) {
        if (!cancelled) {
          console.error('Unable to load notice:', error);

          setErrors({
            submit:
              error.response?.data?.message ||
              error.response?.data?.detail ||
              'Unable to load the notice. Please try again.',
          });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadNotice();

    return () => {
      cancelled = true;
    };
  }, [editId, loadItems, params, user?.id]);

  function setField(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));

    setErrors((current) => ({
      ...current,
      [key]: '',
      submit: '',
    }));
  }

  function validate() {
    const next = {};

    if (!form.title.trim()) {
      next.title = 'Give the item a short, clear title.';
    } else if (form.title.trim().length > 150) {
      next.title = 'Title must be at most 150 characters.';
    }

    if (!form.category.trim()) {
      next.category = 'Category is required.';
    } else if (form.category.trim().length > 60) {
      next.category = 'Category must be at most 60 characters.';
    }

    if (!form.description.trim()) {
      next.description =
        'Add a few sentences of description.';
    } else if (form.description.trim().length > 2000) {
      next.description =
        'Description must be at most 2000 characters.';
    }

    if (!form.location.trim()) {
      next.location = 'Please enter the location.';
    } else if (form.location.trim().length > 200) {
      next.location =
        'Location must be at most 200 characters.';
    }

    if (!form.date) {
      next.date = 'Pick a date.';
    }

    setErrors(next);

    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving || !validate()) return;

    setSaving(true);
    setErrors({});

    const payload = {
      type: form.type,
      title: form.title.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      date: form.date,
      image: form.image || '',
    };

    try {
      let savedItem;

      if (isEditing) {
        savedItem = await updateItem(editId, payload);

        showToast(
          'Your notice has been updated successfully.',
          'teal'
        );
      } else {
        savedItem = await addItem(payload, user);

        showToast(
          'Your notice is live on the board.',
          'teal'
        );
      }

      if (!savedItem?.id) {
        throw new Error(
          'The server did not return the saved notice ID.'
        );
      }

      navigate(`/item/${savedItem.id}`);
    } catch (error) {
      console.error('Unable to save notice:', error);

      const status = error.response?.status;

      let message =
        error.response?.data?.message ||
        error.response?.data?.detail ||
        error.message ||
        'Unable to save your notice. Please try again.';

      if (status === 400) {
        message =
          error.response?.data?.message ||
          'Some details are invalid. Please check the form.';
      } else if (status === 401) {
        message = 'Please log in again to continue.';
      } else if (status === 403) {
        message =
          'You do not have permission to edit this notice.';
      } else if (status === 404) {
        message = 'This notice could not be found.';
      }

      setErrors({ submit: message });
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return (
      <div className="container post-page">
        <div className="signin-gate">
          <h1>{isEditing ? 'Edit notice' : 'Post a notice'}</h1>

          <p>Please log in to continue.</p>

          <div className="gate-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                navigate('/login', {
                  state: {
                    from: isEditing
                      ? `/post?edit=${encodeURIComponent(editId)}`
                      : '/post',
                  },
                })
              }
            >
              Log in
            </button>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/signup')}
            >
              Create an account
            </button>
          </div>
        </div>

        <style>{`
          .post-page {
            padding: 60px 24px;
          }

          .signin-gate {
            max-width: 480px;
            margin: 0 auto;
            text-align: center;
            border: 1px solid var(--line);
            border-radius: var(--radius-m);
            padding: 40px 32px;
            background: var(--card);
          }

          .gate-actions {
            display: flex;
            gap: 12px;
            justify-content: center;
            flex-wrap: wrap;
            margin-top: 20px;
          }
        `}</style>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container post-page">
        <p>Loading notice details...</p>
      </div>
    );
  }

  return (
    <div className="container post-page">
      <div className="page-head">
        <h1>
          {isEditing ? 'Edit notice' : 'Post a notice'}
        </h1>

        <p>
          {isEditing
            ? 'Update the details of your existing notice.'
            : 'Fill in as much detail as you can — specific descriptions help people identify items.'}
        </p>
      </div>

      <form
        className="post-form"
        onSubmit={handleSubmit}
        noValidate
      >
        <div
          className="type-toggle"
          role="group"
          aria-label="Notice type"
        >
          <button
            type="button"
            className={
              form.type === 'lost'
                ? 'type-active type-lost'
                : ''
            }
            onClick={() => setField('type', 'lost')}
          >
            I lost something
          </button>

          <button
            type="button"
            className={
              form.type === 'found'
                ? 'type-active type-found'
                : ''
            }
            onClick={() => setField('type', 'found')}
          >
            I found something
          </button>
        </div>

        <div className="field">
          <label htmlFor="title">Title</label>

          <input
            id="title"
            type="text"
            maxLength={150}
            placeholder="e.g. Silver bike helmet"
            value={form.title}
            onChange={(event) =>
              setField('title', event.target.value)
            }
          />

          {errors.title && (
            <div className="error-text">{errors.title}</div>
          )}
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="category">Category</label>

            <select
              id="category"
              value={form.category}
              onChange={(event) =>
                setField('category', event.target.value)
              }
            >
              {!CATEGORIES.includes(form.category) && (
                <option value={form.category}>
                  {form.category}
                </option>
              )}

              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            {errors.category && (
              <div className="error-text">
                {errors.category}
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="date">
              {form.type === 'lost'
                ? 'Date lost'
                : 'Date found'}
            </label>

            <input
              id="date"
              type="date"
              max={TODAY}
              value={form.date}
              onChange={(event) =>
                setField('date', event.target.value)
              }
            />

            {errors.date && (
              <div className="error-text">{errors.date}</div>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor="location">Location</label>

          <input
            id="location"
            type="text"
            maxLength={200}
            placeholder="e.g. Library, near the main entrance"
            value={form.location}
            onChange={(event) =>
              setField('location', event.target.value)
            }
          />

          {errors.location && (
            <div className="error-text">
              {errors.location}
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="description">Description</label>

          <textarea
            id="description"
            maxLength={2000}
            placeholder="Color, brand, distinguishing marks, what happened..."
            value={form.description}
            onChange={(event) =>
              setField('description', event.target.value)
            }
          />

          {errors.description && (
            <div className="error-text">
              {errors.description}
            </div>
          )}
        </div>

        <div className="field">
          <label>Photo (optional)</label>

          <ImageUploader
            value={form.image}
            onChange={(value) =>
              setField('image', value)
            }
          />
        </div>

        <div className="field contact-note">
          <label>Contact details</label>

          <p className="hint">
            People can contact you at{' '}
            <strong>{user.email}</strong>
            {user.phone ? ` or ${user.phone}` : ''}.
            You can update these details in your account.
          </p>
        </div>

        {errors.submit && (
          <div className="error-text" role="alert">
            {errors.submit}
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={saving}
        >
          {saving
            ? 'Saving...'
            : isEditing
              ? 'Save changes'
              : 'Post notice'}
        </button>

        {isEditing && (
          <button
            type="button"
            className="btn btn-outline btn-block cancel-btn"
            disabled={saving}
            onClick={() => navigate('/dashboard')}
          >
            Cancel
          </button>
        )}
      </form>

      <style>{`
        .post-page {
          padding: 44px 24px 80px;
        }

        .page-head {
          max-width: 60ch;
          margin-bottom: 28px;
        }

        .post-form {
          max-width: 560px;
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: var(--radius-m);
          padding: 30px;
        }

        .type-toggle {
          display: flex;
          border: 1px solid var(--line-strong);
          border-radius: var(--radius-s);
          overflow: hidden;
          margin-bottom: 24px;
        }

        .type-toggle button {
          flex: 1;
          border: none;
          background: var(--card);
          padding: 12px;
          font-weight: 700;
          font-size: 0.92rem;
          cursor: pointer;
          color: var(--ink-soft);
          border-right: 1px solid var(--line-strong);
        }

        .type-toggle button:last-child {
          border-right: none;
        }

        .type-toggle .type-lost {
          background: #f6e3dc;
          color: var(--rust-dark);
        }

        .type-toggle .type-found {
          background: #e2ede8;
          color: var(--teal-dark);
        }

        .contact-note {
          background: #f2efe6;
          border-radius: var(--radius-s);
          padding: 12px 14px;
        }

        .contact-note label {
          margin-bottom: 4px;
        }

        .contact-note p {
          margin: 0;
        }

        .btn-block {
          width: 100%;
          margin-top: 12px;
        }

        .cancel-btn {
          display: block;
        }

        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
}
