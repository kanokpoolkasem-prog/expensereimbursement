import { apiClient, getSiteRoot } from './apiService';

/**
 * Resolves VITE_USER_PROFILE_API or defaults to SharePoint PeopleManager.
 */
export const getUserProfileUrl = () => {
  const custom = import.meta.env.VITE_USER_PROFILE_API;
  if (custom && String(custom).trim()) {
    const siteRoot = getSiteRoot();
    const c = String(custom)
      .trim()
      .replace(/\{VITE_PROXY_BASE_URL\}/g, import.meta.env.VITE_PROXY_BASE_URL || '')
      .replace(/\{VITE_SITE_URL\}/g, siteRoot);
    if (c.startsWith('http')) return c;
    return c.startsWith('/') ? `${siteRoot}${c}` : `${siteRoot}/${c}`;
  }
  return `${getSiteRoot()}/_api/SP.UserProfiles.PeopleManager/GetMyProperties`;
};


const propMap = (props) => {
  const out = {};
  if (!Array.isArray(props.results)) return out;
  for (const p of props.results) {
    const k = p?.Key;
    if (k) out[k] = p?.Value ?? '';
  }
  return out;
};

/**
 * Returns normalized profile for the form: employeeId, givenName, surname, mail
 */
export const fetchUserProfile = async () => {
  const url = getUserProfileUrl();
  const response = await apiClient.get(url);
  const d = response.data?.d;
  const props = propMap(d?.UserProfileProperties);

  const firstName = props['FirstName'] || props['SPS-FirstName'] || '';
  const lastName = props['LastName'] || props['SPS-LastName'] || '';
  const mail =
    props['WorkEmail'] ||
    props['SPS-UserPrincipalName'] ||
    props['UserName'] ||
    '';
  const employeeId =
    props['EmployeeID'] ||
    props['SPS-EmployeeID'] ||
    props['EmployeeId'] ||
    '';

  // const employeeId =
  //   props['EmployeeID'] ||
  //   props['SPS-EmployeeID'] ||
  //   props['EmployeeId'] ||
  //   (props['AccountName'] || '').split('|').pop() ||
  //   '';  

  return {
    employeeId: String(employeeId || ''),
    givenName: String(firstName || ''),
    surname: String(lastName || ''),
    mail: String(mail || ''),
    raw: props
  };
};

export const fetchCurrentUser = async () => {
  const url = `${getSiteRoot()}/_api/web/currentuser`;
  const response = await apiClient.get(url);
  const d = response.data?.d || {};
  const emailRaw = String(d.Email || '').trim();
  const upn = String(d.UserPrincipalName || d.LoginName || '').trim();
  /** Prefer Email; fall back to UPN when it looks like an email (common in SharePoint Online). */
  const email =
    emailRaw ||
    (upn.includes('@') ? upn : '') ||
    (String(upn).includes('|') ? String(upn).split('|').pop().trim() : '');
  return {
    id: Number(d.Id || 0),
    email,
    loginName: String(d.LoginName || ''),
    title: String(d.Title || '')
  };
};
