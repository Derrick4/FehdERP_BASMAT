const DEMO_AVATAR_IDS: Record<string, number> = {
  'admin@basmat.sa': 12,
  'gm@basmat.sa': 11,
  'finance@basmat.sa': 68,
  'accountant@basmat.sa': 47,
  'pm@basmat.sa': 13,
  'site@basmat.sa': 59,
  'procurement@basmat.sa': 45
};

export function getFallbackProfileAvatar(email?: string | null): string | null {
  const normalizedEmail = email?.trim().toLowerCase() ?? '';
  const knownAvatarId = DEMO_AVATAR_IDS[normalizedEmail];
  return knownAvatarId ? `https://i.pravatar.cc/150?img=${knownAvatarId}` : null;
}
