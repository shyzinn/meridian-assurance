'use strict';
function hasRole(user, roles) {
  return Boolean(user && roles.includes(user.role));
}
function canViewClaim(user, claim) {
  return Boolean(user && claim && (user.role === 'staff' || claim.user_id === user.uid || hasRole(user, ['finance', 'admin'])));
}
function profileUpdates(body) {
  const updates = {};
  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim().slice(0, 200);
  return updates;
}
function validClaim(merchant, amount) {
  return typeof merchant === 'string' && Boolean(merchant.trim()) && Number.isFinite(amount) && amount > 0;
}
module.exports = { hasRole, canViewClaim, profileUpdates, validClaim };
