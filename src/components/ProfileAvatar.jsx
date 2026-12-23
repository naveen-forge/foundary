import React from 'react';
import { readValue } from '../utils/storage';

export default function ProfileAvatar({ userId, name, className = '' }) {
  const image = userId ? readValue(`profile-image:${userId}`, '') : '';
  const initial = name?.trim().charAt(0).toUpperCase() || '?';

  return (
    <div className={`profile-avatar ${className}`} aria-label={`${name || 'User'}'s profile photo`}>
      {image ? <img src={image} alt="" /> : initial}
    </div>
  );
}
