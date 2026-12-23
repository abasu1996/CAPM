// Business record visibility is email-aware. UUIDs remain the relationship and
// action-authorization keys; this module never transfers an assignment.
module.exports = {
  _recordEmail(value) {
    const email = String(value || '').trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
  },
  _recordVisibilityEmail(user) {
    // Use the resolved shared user, not an untrusted request payload or display name.
    return this._recordEmail(user?.user?.email || user?.email);
  },
  _recordOwnerPredicate(user, idField, emailField) {
    const id = user?.user?.ID;
    const email = this._recordVisibilityEmail(user);
    const empty = { xpr: [{ ref: [emailField] }, '=', { val: null }, 'or',
      { func: 'trim', args: [{ ref: [emailField] }] }, '=', { val: '' }] };
    const clauses = [];
    if (email) clauses.push({ xpr: [
      { func: 'tolower', args: [{ func: 'trim', args: [{ ref: [emailField] }] }] }, '=', { val: email }
    ] });
    if (id) {
      if (clauses.length) clauses.push('or');
      clauses.push({ xpr: [empty, 'and', { ref: [idField] }, '=', { val: id }] });
    }
    return { xpr: clauses.length ? clauses : this._alwaysFalsePredicate() };
  },
  _reservedRecordPredicate(user) {
    const direct = this._recordOwnerPredicate(user, 'reservedByUser_ID', 'reservedByEmail');
    const email = this._recordVisibilityEmail(user);
    // Older reservations saved the email only as processorEmail. It is evidence
    // for the reserver only when both stored associations identify that same user.
    if (!email) return direct;
    return { xpr: [direct, 'or', { xpr: [
      { ref: ['reservedByEmail'] }, '=', { val: null }, 'and',
      { ref: ['reservedByUser_ID'] }, '=', { ref: ['processorUser_ID'] }, 'and',
      { func: 'tolower', args: [{ func: 'trim', args: [{ ref: ['processorEmail'] }] }] }, '=', { val: email }
    ] }] };
  },
  _taskRecordVisibilityPredicates(user, delegatorIds = []) {
    const clauses = [
      this._recordOwnerPredicate(user, 'processorUser_ID', 'processorEmail'), 'or',
      this._recordOwnerPredicate(user, 'assignedUser_ID', 'assignedUserEmail')
    ];
    // Active delegation remains a UUID relationship. Email reuse must not revive it.
    for (const id of [...new Set(delegatorIds.filter(Boolean))]) {
      clauses.push('or', { ref: ['processorUser_ID'] }, '=', { val: id },
        'or', { ref: ['assignedUser_ID'] }, '=', { val: id });
    }
    return clauses;
  },
  _taskRecordVisible(task, user, delegatorIds = []) {
    const email = this._recordVisibilityEmail(user);
    const ownId = user?.user?.ID;
    const match = (id, storedEmail) => {
      const persisted = this._recordEmail(storedEmail);
      return String(storedEmail || '').trim()
        ? Boolean(persisted && email && persisted === email) : Boolean(ownId && id === ownId);
    };
    return match(task.processorUser_ID, task.processorEmail)
      || match(task.assignedUser_ID, task.assignedUserEmail)
      || delegatorIds.includes(task.processorUser_ID)
      || delegatorIds.includes(task.assignedUser_ID);
  },
  async _captureTaskRecordEmails(req, task, request) {
    const assigned = task.assignedUser_ID
      ? await this._getUser(req, task.assignedUser_ID, this.masterEntities.Users) : null;
    const processor = task.processorUser_ID
      ? task.processorUser_ID === task.assignedUser_ID ? assigned
        : await this._getUser(req, task.processorUser_ID, this.masterEntities.Users) : null;
    const requesterEmail = id => id && id === request?.requesterUser_ID
      ? this._recordEmail(request.requesterEmail) : '';
    return {
      assignedUserEmail: this._recordEmail(assigned?.email) || requesterEmail(task.assignedUser_ID) || null,
      processorEmail: this._recordEmail(processor?.email) || requesterEmail(task.processorUser_ID)
        || this._recordEmail(task.processorEmail) || null
    };
  }
};
