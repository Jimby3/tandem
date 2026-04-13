export function isTabActive(pathname: string, href: string): boolean {
return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function getTabAriaCurrent(pathname: string, href: string): 'page' | undefined {
return isTabActive(pathname, href) ? 'page' : undefined;
}
