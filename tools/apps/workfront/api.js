/*
 * Copyright 2026 Adobe Systems Incorporated
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/* global globalThis */
import loadConfig from './config.js';
import {
  addPageLink, assignmentUpdates, conflictingFields, isLinkedToPage, pageKey, parsePageUrl,
  removePageLink,
  sameIds, taskCapabilities, taskDraft, taskUpdates,
} from './model.js';

const API_VERSION = 'v21.0';
const COMMON_FIELDS = 'ID,referenceNumber,name,description,status,plannedCompletionDate,URL,notes:noteText,notes:owner:name,notes:entryDate';
const PROJECT_FIELDS = `${COMMON_FIELDS},ownerID,projectUsers:userID`;
const TASK_FIELDS = `${COMMON_FIELDS},projectID,assignedToID,teamID,assignments:assignedToID,assignments:teamID,assignments:roleID,priority,percentComplete,enteredByID,enteredBy:name,lastUpdateDate`;
const USER_FIELDS = 'ID,name,emailAddr,isActive,roleID,userRoles:roleID';
const CURRENT_USER_FIELDS = `${USER_FIELDS},licenseType,accessLevel:accessLevelPermissions:*`;
const PAGE_SIZE = 100;

export class WorkfrontError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'WorkfrontError';
    this.status = options.status;
    this.uncertain = options.uncertain || false;
  }
}

function normalize(raw, type, origin) {
  if (!raw?.ID || typeof raw.name !== 'string') {
    throw new WorkfrontError('Workfront returned an incomplete item.');
  }
  const link = parsePageUrl(raw.URL);
  const statuses = {
    CUR: 'In progress', INP: 'In progress', NEW: 'Not started', PLN: 'Planning', CPL: 'Complete', ONH: 'On hold',
  };
  return {
    id: raw.ID,
    type,
    reference: raw.referenceNumber ? `${type === 'project' ? 'PRJ' : 'TSK'}-${raw.referenceNumber}` : raw.ID,
    name: raw.name,
    description: raw.description || '',
    url: `${origin}/${type}/${encodeURIComponent(raw.ID)}/overview`,
    status: statuses[raw.status] || raw.status || '',
    statusCode: raw.status || '',
    dueDate: raw.plannedCompletionDate || null,
    priority: raw.priority ?? 2,
    percentComplete: raw.percentComplete ?? 0,
    requesterId: raw.enteredByID,
    requesterName: raw.enteredBy?.name || '',
    lastUpdateDate: raw.lastUpdateDate || null,
    projectId: raw.projectID,
    ownerId: raw.ownerID,
    memberIds: [...new Set([
      raw.ownerID, ...(raw.projectUsers || []).map((entry) => entry.userID),
    ].filter(Boolean))],
    // The task's primary assignee (the user the "Assign to" field changes).
    assignedToId: raw.assignedToID || '',
    // Teams assigned to the task (a team cannot be its primary assignee).
    teamIds: [...new Set([
      raw.teamID, ...(raw.assignments || []).map((entry) => entry.teamID),
    ].filter(Boolean))],
    assigneeIds: [...new Set([
      raw.assignedToID, ...(raw.assignments || []).map((entry) => entry.assignedToID),
    ].filter(Boolean))],
    // Role-only assignments: a job role is assigned but no specific user has been picked yet.
    roleIds: [...new Set((raw.assignments || [])
      .filter((entry) => !entry.assignedToID).map((entry) => entry.roleID).filter(Boolean))],
    pageUrl: typeof raw.URL === 'string' ? raw.URL.trim() : '',
    siteIds: link ? [link.siteId] : [],
    pageLinks: link?.path ? [link] : [],
    notes: (raw.notes || []).map((note) => ({
      text: note.noteText || '',
      author: note.owner?.name || '',
      date: note.entryDate || null,
    })),
  };
}

export function createWorkfrontClient({
  workfrontOrigin, proxyOrigin, getToken = () => '', fetchImpl = globalThis.fetch,
}) {
  let origin;
  try {
    const url = new URL(workfrontOrigin);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.workfront.com') || url.username || url.password) {
      throw new Error('Invalid origin');
    }
    origin = url.origin;
  } catch {
    throw new WorkfrontError('Configure a valid HTTPS Workfront origin.');
  }
  let apiBase = origin;
  if (proxyOrigin) {
    try {
      const url = new URL(proxyOrigin);
      const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
      const credentials = url.username || url.password;
      if ((url.protocol !== 'https:' && !local) || credentials || url.search || url.hash) {
        throw new Error('Invalid proxy');
      }
      // Keep the path so an Adobe I/O Runtime action URL can be used as the proxy.
      apiBase = `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
    } catch {
      throw new WorkfrontError('Configure a valid HTTPS Workfront proxy URL.');
    }
  }
  const base = `${apiBase}/attask/api/${API_VERSION}`;
  const pendingLinks = new Map();
  let knownStatuses = { byGroup: {}, all: [] };
  let knownGroups = {};

  async function request(resource, parameters = {}, method = 'GET') {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const params = new URLSearchParams(parameters);
    const writing = method !== 'GET';
    try {
      const token = getToken();
      if (!token) throw new WorkfrontError('The Experience Workspace Workfront token is unavailable. Reopen the plugin and retry.');
      const response = await fetchImpl(`${base}/${resource}${writing ? '' : `?${params}`}`, {
        method,
        credentials: 'omit',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(writing ? { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' } : {}),
        },
        body: writing ? params : undefined,
      });
      if (response.status === 401) throw new WorkfrontError('Workfront rejected the Experience Workspace token. Check that this token has access to the configured Workfront tenant.', { status: 401 });
      if (response.status === 403) throw new WorkfrontError('You do not have permission to perform this Workfront action.', { status: 403 });
      if (!response.ok) {
        const detail = await response.json().then((body) => body?.error?.message, () => '');
        throw new WorkfrontError(`Workfront could not complete the request (${response.status})${detail ? `: ${detail}` : '.'}`, { status: response.status, uncertain: writing && response.status >= 500 });
      }
      const payload = await response.json();
      if (payload.error) throw new WorkfrontError(payload.error.message || 'Workfront rejected the request.');
      return Object.hasOwn(payload, 'data') ? payload.data : payload;
    } catch (error) {
      if (error instanceof WorkfrontError) throw error;
      throw new WorkfrontError(writing
        ? 'The write could not be confirmed. Check Workfront before trying again.'
        : 'Workfront could not be reached. Check your connection and retry.', { uncertain: writing });
    } finally {
      clearTimeout(timeout);
    }
  }

  async function readAll(resource, fields) {
    const records = [];
    const seen = new Set();
    for (let offset = 0; ; offset += PAGE_SIZE) {
      // Pages must be processed sequentially to detect repeated results.
      // eslint-disable-next-line no-await-in-loop
      const batch = await request(`${resource}/search`, {
        fields, $$LIMIT: PAGE_SIZE, $$FIRST: offset, ID_Sort: 'asc',
      });
      if (!Array.isArray(batch)) throw new WorkfrontError('Workfront returned an invalid result list.');
      if (batch.length && batch.every((entry) => seen.has(entry.ID))) {
        throw new WorkfrontError('Workfront is not advancing through result pages.');
      }
      batch.forEach((entry) => {
        if (!seen.has(entry.ID)) records.push(entry);
        seen.add(entry.ID);
      });
      if (batch.length < PAGE_SIZE) return records;
    }
  }

  async function readTask(taskId) {
    const raw = await request(`task/${encodeURIComponent(taskId)}`, { fields: TASK_FIELDS });
    return labelled(normalize(raw, 'task', origin));
  }

  // Workfront has no conditional writes, so these checks narrow, but cannot close, the race window.
  async function verifyLink(taskId, page) {
    let verified;
    try {
      verified = await readTask(taskId);
    } catch {
      throw new WorkfrontError('The page link was saved but could not be verified. Refresh and check Workfront before making further changes.', { uncertain: true });
    }
    if (!isLinkedToPage(verified, page)) {
      throw new WorkfrontError(`Someone else changed the link of "${verified.name}" at the same time${verified.pageUrl ? ` to ${verified.pageUrl}` : ''}. Refresh and check Workfront.`, { uncertain: true });
    }
  }

  async function writeTask(taskId, updates) {
    const raw = await request(`task/${encodeURIComponent(taskId)}`, {
      ...updates, fields: TASK_FIELDS,
    }, 'PUT');
    try {
      return labelled(normalize(raw, 'task', origin));
    } catch {
      throw new WorkfrontError('The task may have changed, but its response was incomplete. Refresh and check Workfront before trying again.', { uncertain: true });
    }
  }

  // Task statuses (with custom ones) per group; any failure just falls back to the defaults.
  async function loadStatuses(projectGroups) {
    const groupIds = [...new Set(projectGroups.map((entry) => entry.groupID).filter(Boolean))];
    const lists = await Promise.all(groupIds.slice(0, 25).map(async (groupID) => {
      try {
        const data = await request('CSTEM/taskGroupStatuses', { groupID });
        return [groupID, Array.isArray(data) ? data : []];
      } catch {
        return [groupID, []];
      }
    }));
    const clean = (entries) => entries
      .filter((entry) => entry.value && entry.label)
      .map((entry) => ({
        value: entry.value, label: entry.label, equatesWith: entry.equatesWith || entry.value,
      }));
    const byGroup = Object.fromEntries(lists.map(([id, entries]) => [id, clean(entries)])
      .filter(([, entries]) => entries.length));
    const unique = (entries) => [...new Map(entries.map((entry) => [entry.value, entry])).values()];
    let all = unique(Object.values(byGroup).flat());
    if (!all.length) {
      // No group lists: use the account-wide task statuses.
      const legacy = await request('CSTEM/search', {
        enumClass: 'STATUS_TASK', fields: 'label,value,equatesWith,groupID', $$LIMIT: 200,
      }).catch(() => []);
      all = unique(clean(Array.isArray(legacy) ? legacy : []));
    }
    return { byGroup, all };
  }

  function labelled(task) {
    const list = knownStatuses.byGroup[knownGroups[task.projectId]] || knownStatuses.all;
    const match = list.find((entry) => entry.value === task.statusCode);
    if (!match) return task;
    return { ...task, status: match.label, statusEquates: match.equatesWith };
  }

  return {
    mode: 'live',
    origin,
    async load() {
      const [currentUsers, projects, tasks, users, teams, projectGroups] = await Promise.all([
        request('user/search', { ID: '$$USER.ID', fields: CURRENT_USER_FIELDS }),
        readAll('project', PROJECT_FIELDS),
        readAll('task', TASK_FIELDS),
        readAll('user', USER_FIELDS),
        // Teams only add choices to the "Assign to" field, so they must never block loading.
        readAll('team', 'ID,name').catch(() => []),
        // Statuses are defined per group, so find each project's group (never blocks loading).
        readAll('project', 'ID,groupID').catch(() => []),
      ]);
      const statuses = await loadStatuses(projectGroups);
      const groupByProject = Object.fromEntries(projectGroups
        .filter((entry) => entry.ID && entry.groupID).map((entry) => [entry.ID, entry.groupID]));
      knownStatuses = statuses;
      knownGroups = groupByProject;
      const currentUser = Array.isArray(currentUsers) ? currentUsers[0] : null;
      if (!currentUser?.ID) throw new WorkfrontError('Workfront did not identify the current user.');
      const people = new Map(users.map((user) => [user.ID, user]));
      people.set(currentUser.ID, currentUser);
      return {
        userId: currentUser.ID,
        capabilities: taskCapabilities(currentUser),
        projects: projects.map((raw) => normalize(raw, 'project', origin)),
        tasks: tasks.map((raw) => labelled(normalize(raw, 'task', origin))),
        statuses,
        projectGroups: groupByProject,
        users: [...people.values()].map((user) => ({
          id: user.ID,
          name: user.name,
          email: user.emailAddr || '',
          active: user.isActive !== false,
          roleIds: [...new Set([
            user.roleID, ...(user.userRoles || []).map((entry) => entry.roleID),
          ].filter(Boolean))],
        })).sort((first, second) => first.name.localeCompare(second.name)),
        teams: teams.filter((team) => team.ID && team.name)
          .map((team) => ({ id: team.ID, name: team.name }))
          .sort((first, second) => first.name.localeCompare(second.name)),
      };
    },
    linkPage(taskId, page) {
      const key = `${taskId}:${pageKey(page)}`;
      if (pendingLinks.has(key)) return pendingLinks.get(key);
      const operation = (async () => {
        const latest = await readTask(taskId);
        const result = addPageLink(latest, page);
        if (!result.added) return result;
        await request(`task/${encodeURIComponent(taskId)}`, { URL: result.item.pageUrl }, 'PUT');
        await verifyLink(taskId, page);
        return result;
      })().finally(() => pendingLinks.delete(key));
      pendingLinks.set(key, operation);
      return operation;
    },
    unlinkPage(taskId, page) {
      const key = `unlink:${taskId}:${pageKey(page)}`;
      if (pendingLinks.has(key)) return pendingLinks.get(key);
      const operation = (async () => {
        const latest = await readTask(taskId);
        const result = removePageLink(latest, page);
        if (!result.removed) return result;
        // An empty URL clears the field; only done while the task still points at this page.
        await request(`task/${encodeURIComponent(taskId)}`, { URL: '' }, 'PUT');
        let verified;
        try {
          verified = await readTask(taskId);
        } catch {
          throw new WorkfrontError('The page link was cleared but could not be verified. Refresh and check Workfront before making further changes.', { uncertain: true });
        }
        if (verified.pageUrl) {
          throw new WorkfrontError(`Workfront did not clear the link of "${verified.name}" (it still points to ${verified.pageUrl}). Refresh and check Workfront.`, { uncertain: true });
        }
        return { item: verified, removed: true };
      })().finally(() => pendingLinks.delete(key));
      pendingLinks.set(key, operation);
      return operation;
    },
    async updateTask(task, values) {
      const updates = taskUpdates(task, values);
      if (!Object.keys(updates).length) return task;
      const latest = await readTask(task.id);
      const conflicts = conflictingFields(task, latest, updates);
      if (conflicts.length) {
        throw new WorkfrontError(`Someone else changed the ${conflicts.join(', ')} of "${task.name}" in Workfront. Your changes were not saved. Refresh to load the latest values, then edit again.`);
      }
      const { assignments, ...fields } = updates;
      // Writing assignments replaces the task's whole list, so everything is sent in one
      // "updates" document and role-only assignments are carried over from the latest read.
      const saved = await writeTask(task.id, assignments ? {
        updates: JSON.stringify({
          ...fields,
          ...assignmentUpdates(assignments.userIds, assignments.teamIds, latest.roleIds),
        }),
      } : fields);
      if (assignments && !(sameIds(saved.assigneeIds, assignments.userIds)
        && sameIds(saved.teamIds, assignments.teamIds))) {
        // eslint-disable-next-line no-console
        console.error('[workfront] Assignment write not confirmed', {
          requested: assignments,
          saved: { userIds: saved.assigneeIds, teamIds: saved.teamIds },
        });
        throw new WorkfrontError(`Workfront did not confirm the new assignees (it still lists ${saved.assigneeIds.length} user(s) and ${saved.teamIds.length} team(s)). Refresh and check Workfront before trying again.`, { uncertain: true });
      }
      return saved;
    },
    completeTask(taskId) {
      return writeTask(taskId, { status: 'CPL', percentComplete: 100 });
    },
    // Comments are read per task: Workfront returns the task's notes list empty in bulk searches.
    async loadNotes(taskId) {
      const data = await request('note/search', {
        noteObjCode: 'TASK',
        objID: taskId,
        fields: 'ID,noteText,owner:name,entryDate',
        entryDate_Sort: 'desc',
        $$LIMIT: 100,
      });
      if (!Array.isArray(data)) throw new WorkfrontError('Workfront returned an invalid comment list.');
      return data.filter((note) => typeof note.noteText === 'string').map((note) => ({
        text: note.noteText, author: note.owner?.name || '', date: note.entryDate || null,
      }));
    },
    async addNote(taskId, text, mentions = []) {
      if (!text.trim()) throw new WorkfrontError('Enter an update before posting.');
      const note = { noteObjCode: 'TASK', objID: taskId, noteText: text.trim() };
      const raw = await request('note', {
        // Tagged users are sent as USER tags so Workfront notifies them.
        ...(mentions.length ? {
          updates: JSON.stringify({
            ...note,
            tags: mentions.map((user) => ({ objID: user.id, objObjCode: 'USER', userID: user.id })),
          }),
        } : note),
        fields: 'ID,noteText,owner:name,entryDate',
      }, 'POST');
      if (!raw?.ID || typeof raw.noteText !== 'string') {
        throw new WorkfrontError('The update may have been posted, but its response was incomplete. Refresh and check Workfront before posting again.', { uncertain: true });
      }
      return { text: raw.noteText, author: raw.owner?.name || '', date: raw.entryDate || null };
    },
    async createTask(values, page) {
      const draft = taskDraft(values, page);
      const fields = {
        name: draft.name,
        projectID: draft.projectId,
        description: draft.description,
        URL: draft.pageUrl,
        priority: draft.priority,
        ...(draft.dueDate ? { plannedCompletionDate: draft.dueDate } : {}),
      };
      const several = draft.assigneeIds.length > 1 || draft.teamIds.length > 1;
      const raw = await request('task', {
        // One user and/or one team use the plain fields; more are sent as an assignment list.
        ...(several ? {
          updates: JSON.stringify({
            ...fields, ...assignmentUpdates(draft.assigneeIds, draft.teamIds),
          }),
        } : {
          ...fields,
          ...(draft.assigneeIds.length ? { assignedToID: draft.assigneeIds[0] } : {}),
          ...(draft.teamIds.length ? { teamID: draft.teamIds[0] } : {}),
        }),
        fields: TASK_FIELDS,
      }, 'POST');
      try {
        return labelled(normalize(raw, 'task', origin));
      } catch {
        throw new WorkfrontError('The task may have been created, but its response was incomplete. Check Workfront before trying again.', { uncertain: true });
      }
    },
  };
}

export async function connectWorkfront(host, search = '') {
  if (new URLSearchParams(search).has('demo')) {
    // eslint-disable-next-line import/no-cycle -- demo client is lazy-loaded only in ?demo mode
    const { createDemoClient, DEMO_CONTEXT } = await import('./demo.js');
    const context = host.context || { ...DEMO_CONTEXT };
    return { client: createDemoClient(context), context };
  }
  if (!host.embedded || !host.context) {
    throw new Error('Open Workfront from the Experience Workspace editor to load page context.');
  }
  const config = await loadConfig(host.context.siteId, host.actions?.daFetch);
  return {
    client: createWorkfrontClient({ ...config, getToken: () => host.getToken() }),
    context: host.context,
  };
}
