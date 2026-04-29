import { apiClient, getRequestDigest, getSiteRoot } from './apiService';

const masterListName = import.meta.env.VITE_LIST_MASTER || 'TravelReimbursement';
const detailListName = import.meta.env.VITE_LIST_DETAIL || 'TravelReimbursementDetails';
/** Optional: GUID or list title. If it looks like a GUID → `lists(guid'…')`; else → `GetByTitle('…')`; if empty → title from VITE_LIST_MASTER / VITE_LIST_DETAIL. */
const listIdHeader = String(import.meta.env.VITE_LIST_ID_HEADER || '').trim();
const listIdDetail = String(import.meta.env.VITE_LIST_ID_DETAIL || '').trim();
const approverFieldName = import.meta.env.VITE_APPROVER_FIELD || 'Approver';

const siteRoot = () => getSiteRoot();

const isSharePointListGuid = (value) =>
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/i.test(
    String(value || '').trim()
  );

/**
 * @param {string} titleFallback - Used when idOrTitle is empty (GetByTitle).
 * @param {string} idOrTitle - SharePoint list GUID, or exact list title for GetByTitle.
 */
const listSegment = (titleFallback, idOrTitle) => {
  const raw = String(idOrTitle || '').trim();
  if (raw && isSharePointListGuid(raw)) {
    return `web/lists(guid'${raw}')`;
  }
  if (raw) {
    return `web/lists/GetByTitle('${raw.replace(/'/g, "''")}')`;
  }
  const title = String(titleFallback || '').trim();
  return `web/lists/GetByTitle('${title.replace(/'/g, "''")}')`;
};

const masterListPath = () => `${siteRoot()}/_api/${listSegment(masterListName, listIdHeader)}`;
const detailListPath = () => `${siteRoot()}/_api/${listSegment(detailListName, listIdDetail)}`;

const entityTypeCache = new Map();

export const getListEntityType = async (isDetail = false) => {
  const key = isDetail ? 'detail' : 'header';
  if (entityTypeCache.has(key)) return entityTypeCache.get(key);
  const path = isDetail ? detailListPath() : masterListPath();
  const res = await apiClient.get(`${path}?$select=ListItemEntityTypeFullName`);
  const t = res.data?.d?.ListItemEntityTypeFullName;
  if (!t) throw new Error('Could not resolve ListItemEntityTypeFullName');
  entityTypeCache.set(key, t);
  return t;
};

const writeHeaders = async (method = null) => {
  const digest = await getRequestDigest();
  return {
    Accept: 'application/json;odata=verbose',
    'Content-Type': 'application/json;odata=verbose',
    'X-RequestDigest': digest,
    ...(method ? { 'X-HTTP-Method': method, 'IF-MATCH': '*' } : {})
  };
};

const unwrapResults = (response) => response.data?.d?.results || [];

const unwrapItem = (response) => response.data?.d || null;

const escapeODataValue = (value) => String(value || '').replace(/'/g, "''");

const personSelect = ['Id', 'Title', 'EMail'];

const masterSelect = [
  'Id',
  'EmployeeId',
  'givenName',
  'surname',
  'mail',
  'daterequest',
  'requirementDetails',
  'Status',
  `${approverFieldName}/Id`,
  `${approverFieldName}/Title`,
  `${approverFieldName}/EMail`,
  'AuthorId'
].join(',');

const masterExpand = `${approverFieldName}`;

const normalizePerson = (user) => {
  if (!user) return null;
  return {
    id: Number(user.Id || user.ID || 0),
    title: String(user.Title || user.title || ''),
    email: String(user.EMail || user.Email || user.email || '')
  };
};

const normalizeMasterItem = (item) => {
  if (!item) return null;
  return {
    ...item,
    Approver: normalizePerson(item[approverFieldName])
  };
};

/**
 * Fetch all header items matching optional OData $filter (for export / large sets use paging on server).
 */
export const getMasterItems = async (opts = {}) => {
  const { orderBy = 'Id desc', filter = '', top = 5000, skip = 0 } = opts;
  let qs = `?$select=${encodeURIComponent(masterSelect)}&$expand=${encodeURIComponent(masterExpand)}&$orderby=${encodeURIComponent(orderBy)}&$top=${top}&$skip=${skip}`;
  if (filter) qs += `&$filter=${encodeURIComponent(filter)}`;
  const response = await apiClient.get(`${masterListPath()}/items${qs}`);
  return unwrapResults(response).map(normalizeMasterItem);
};

/**
 * Dashboard rows: givenName, surname, Status (SharePoint REST $select).
 * Optional override: VITE_DASHBOARD_NAME_FIELDS=givenName,surname
 */
export const getDashboardItems = async (top = 5000) => {
  const nameFields = String(import.meta.env.VITE_DASHBOARD_NAME_FIELDS || 'givenName,surname')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const fn = nameFields[0] || 'givenName';
  const sn = nameFields[1] || 'surname';
  const sel = encodeURIComponent(`Id,${fn},${sn},Status`);
  const response = await apiClient.get(
    `${masterListPath()}/items?$select=${sel}&$orderby=Id desc&$top=${top}`
  );
  return unwrapResults(response).map((row) => ({
    Id: row.Id ?? row.ID,
    givenName: String(row[fn] ?? ''),
    surname: String(row[sn] ?? ''),
    Status: row.Status
  }));
};

export const getMasterItemById = async (id) => {
  const response = await apiClient.get(
    `${masterListPath()}/items(${id})?$select=${encodeURIComponent(masterSelect)}&$expand=${encodeURIComponent(masterExpand)}`
  );
  return normalizeMasterItem(unwrapItem(response));
};

export const getDetailItemsByMasterId = async (masterId) => {
  const mid = Number(masterId);
  const sel = encodeURIComponent('Id,expensereimbursementid,reimbursementtype,paymentcode,amount');
  const response = await apiClient.get(
    `${detailListPath()}/items?$select=${sel}&$filter=expensereimbursementid eq ${mid}&$orderby=Id asc`
  );
  return unwrapResults(response);
};

export const getAllDetailItems = async (top = 5000) => {
  const response = await apiClient.get(
    `${detailListPath()}/items?$orderby=Id desc&$top=${top}`
  );
  return unwrapResults(response);
};

export const createMaster = async (payload) => {
  const headers = await writeHeaders();
  const type = await getListEntityType(false);
  const body = { __metadata: { type }, ...payload };
  const response = await apiClient.post(`${masterListPath()}/items`, body, { headers });
  return unwrapItem(response);
};

export const updateMaster = async (id, payload) => {
  const headers = await writeHeaders('MERGE');
  const type = await getListEntityType(false);
  const body = { __metadata: { type }, ...payload };
  await apiClient.post(`${masterListPath()}/items(${id})`, body, { headers });
};

/**
 * MERGE only Status (Choice/Text). OData field name must match list internal name (e.g. Status).
 * Example URL: POST {site}/_api/web/lists(guid'{VITE_LIST_ID_HEADER}')/items(123)
 * Headers: X-HTTP-Method: MERGE, IF-MATCH: *, X-RequestDigest: {digest}
 * Body: { "__metadata": { "type": "SP.Data.{ListName}ListItem" }, "Status": "Approved" }
 */
export const updateMasterStatus = async (id, status) => {
  const headers = await writeHeaders('MERGE');
  const type = await getListEntityType(false);
  const body = { __metadata: { type }, Status: String(status) };
  await apiClient.post(`${masterListPath()}/items(${Number(id)})`, body, { headers });
};

export const deleteMaster = async (id) => {
  const headers = await writeHeaders('DELETE');
  await apiClient.post(`${masterListPath()}/items(${id})`, {}, { headers });
};

export const createDetail = async (payload) => {
  const headers = await writeHeaders();
  const type = await getListEntityType(true);
  const body = { __metadata: { type }, ...payload };
  const response = await apiClient.post(`${detailListPath()}/items`, body, { headers });
  return unwrapItem(response);
};

export const updateDetail = async (id, payload) => {
  const headers = await writeHeaders('MERGE');
  const type = await getListEntityType(true);
  const body = { __metadata: { type }, ...payload };
  await apiClient.post(`${detailListPath()}/items(${id})`, body, { headers });
};

export const deleteDetail = async (id) => {
  const headers = await writeHeaders('DELETE');
  await apiClient.post(`${detailListPath()}/items(${id})`, {}, { headers });
};

export const createMasterWithDetails = async (masterPayload, details) => {
  const master = await createMaster(masterPayload);
  const masterId = master?.Id ?? master?.ID;
  if (!masterId) throw new Error('Failed to create header item');

  for (const row of details) {
    await createDetail({
      expensereimbursementid: masterId,
      reimbursementtype: row.reimbursementtype,
      paymentcode: String(row.paymentcode || ''),
      amount: Number(row.amount)
    });
  }

  return masterId;
};

export const searchSiteUsers = async (query) => {
  const term = String(query || '').trim();
  if (term.length < 2) return [];
  const safe = escapeODataValue(term);
  const response = await apiClient.get(
    `${siteRoot()}/_api/web/siteusers?$select=Id,Title,EMail,LoginName&$filter=(substringof('${safe}',Title) or substringof('${safe}',EMail))&$top=10`
  );
  return unwrapResults(response)
    .map((user) => ({
      id: Number(user.Id || 0),
      title: String(user.Title || ''),
      email: String(user.EMail || ''),
      loginName: String(user.LoginName || '')
    }))
    .filter((user) => user.id > 0);
};

export const getSiteUserByEmail = async (email) => {
  const safe = escapeODataValue(email);
  const response = await apiClient.get(
    `${siteRoot()}/_api/web/siteusers?$select=Id,Title,EMail,LoginName&$filter=EMail eq '${safe}'&$top=1`
  );
  return searchResultFirst(response);
};

const searchResultFirst = (response) => {
  const item = unwrapResults(response)[0];
  if (!item) return null;
  return {
    id: Number(item.Id || 0),
    title: String(item.Title || ''),
    email: String(item.EMail || ''),
    loginName: String(item.LoginName || '')
  };
};

export const buildCurrentUserFilter = (userId) => `AuthorId eq ${Number(userId)}`;
export const buildApproverFilter = (userId) =>
  `ApproverId eq ${Number(userId)} and Status eq 'Pending'`;

export const getPeopleFieldExamples = () => ({
  getLookupUserByEmail: `${siteRoot()}/_api/web/siteusers?$select=Id,Title,EMail&$filter=EMail eq 'manager@tenant.com'&$top=1`,
  getLookupUserByName: `${siteRoot()}/_api/web/siteusers?$select=Id,Title,EMail,LoginName&$filter=(substringof('kanok',Title) or substringof('kanok',EMail))&$top=10`,
  getListItemsWithPeople:
    `${siteRoot()}/_api/${listSegment(masterListName, listIdHeader)}/items?$select=Id,EmployeeId,${approverFieldName}/Id,${approverFieldName}/Title,${approverFieldName}/EMail&$expand=${approverFieldName}`,
  postSaveApprover:
    `${siteRoot()}/_api/${listSegment(masterListName, listIdHeader)}/items`,
  mergeStatusApproved: {
    method: 'POST',
    url: `${siteRoot()}/_api/${listSegment(masterListName, listIdHeader)}/items(123)`,
    headers: {
      Accept: 'application/json;odata=verbose',
      'Content-Type': 'application/json;odata=verbose',
      'X-HTTP-Method': 'MERGE',
      'IF-MATCH': '*',
      'X-RequestDigest': '{formDigest}'
    },
    body: {
      __metadata: { type: '{ListItemEntityTypeFullName from list?$select=ListItemEntityTypeFullName}' },
      Status: 'Approved'
    }
  },
  mergeStatusRejected: {
    method: 'POST',
    url: `${siteRoot()}/_api/${listSegment(masterListName, listIdHeader)}/items(123)`,
    headers: {
      Accept: 'application/json;odata=verbose',
      'Content-Type': 'application/json;odata=verbose',
      'X-HTTP-Method': 'MERGE',
      'IF-MATCH': '*',
      'X-RequestDigest': '{formDigest}'
    },
    body: {
      __metadata: { type: '{ListItemEntityTypeFullName}' },
      Status: 'Rejected'
    }
  }
});

const encodeFileName = (name) => encodeURIComponent(String(name || '').replace(/'/g, "''"));

export const getAttachments = async (masterId) => {
  const response = await apiClient.get(
    `${masterListPath()}/items(${Number(masterId)})/AttachmentFiles`
  );
  return unwrapResults(response).map((file) => ({
    fileName: String(file.FileName || ''),
    serverRelativeUrl: String(file.ServerRelativeUrl || ''),
    timeLastModified: file.TimeLastModified != null ? String(file.TimeLastModified) : ''
  }));
};

/** Absolute URL for opening/downloading an attachment (same host as VITE_PROXY_BASE_URL / site root). */
export const getAttachmentFileHref = (serverRelativeUrl) => {
  const root = getSiteRoot().replace(/\/$/, '');
  const path = String(serverRelativeUrl || '').trim();
  if (!path) return '';
  const rel = path.startsWith('/') ? path : `/${path}`;
  return `${root}${rel}`;
};

export const uploadAttachment = async (masterId, file) => {
  const digest = await getRequestDigest();
  const endpoint = `${masterListPath()}/items(${Number(masterId)})/AttachmentFiles/add(FileName='${encodeFileName(file.name)}')`;
  await apiClient.post(endpoint, file, {
    headers: {
      Accept: 'application/json;odata=verbose',
      'X-RequestDigest': digest,
      'Content-Type': file.type || 'application/octet-stream'
    }
  });
};

export const deleteAttachment = async (masterId, fileName) => {
  const digest = await getRequestDigest();
  const endpoint = `${masterListPath()}/items(${Number(masterId)})/AttachmentFiles/getByFileName('${encodeFileName(fileName)}')`;
  await apiClient.post(
    endpoint,
    {},
    {
      headers: {
        Accept: 'application/json;odata=verbose',
        'X-RequestDigest': digest,
        'X-HTTP-Method': 'DELETE',
        'IF-MATCH': '*'
      }
    }
  );
};

export const updateMasterWithDetails = async (id, masterPayload, details) => {
  await updateMaster(id, masterPayload);
  const existing = await getDetailItemsByMasterId(id);
  for (const item of existing) {
    await deleteDetail(item.Id || item.ID);
  }
  for (const row of details) {
    await createDetail({
      expensereimbursementid: Number(id),
      reimbursementtype: row.reimbursementtype,
      paymentcode: String(row.paymentcode || ''),
      amount: Number(row.amount)
    });
  }
};

export const deleteMasterWithDetails = async (id) => {
  const existing = await getDetailItemsByMasterId(id);
  for (const item of existing) {
    await deleteDetail(item.Id || item.ID);
  }
  await deleteMaster(id);
};
