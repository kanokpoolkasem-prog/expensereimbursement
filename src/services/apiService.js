import axios from 'axios';

const proxyPrefix = import.meta.env.VITE_PROXY_PREFIX || '/sp-api';

export const apiClient = axios.create({
  baseURL: proxyPrefix,
  headers: {
    Accept: 'application/json;odata=verbose',
    'Content-Type': 'application/json;odata=verbose'
  }
});

/**
 * SharePoint site root URL (no trailing slash), e.g. https://tenant.sharepoint.com/sites/MySite
 */
export const getSiteRoot = () => {
  const explicitSiteUrl = import.meta.env.VITE_SITE_URL || '';
  if (explicitSiteUrl) return explicitSiteUrl.replace(/\/$/, '');

  const proxyBase =
    import.meta.env.VITE_PROXY_BASE_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    'http://localhost:3000';
  return String(proxyBase).replace(/\/$/, '');
};

export const getRequestDigest = async () => {
  const siteRoot = getSiteRoot();
  const response = await apiClient.post(`${siteRoot}/_api/contextinfo`, {});
  return response.data?.d?.GetContextWebInformation?.FormDigestValue;
};
