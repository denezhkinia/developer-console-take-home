# Developer Console

A console where an organization's members manage API keys, usage, members and billing on an AI platform that a Provider resells under its own Brand.

## Tenancy

**Provider**:
A company that resells the platform. It owns the Roles, the Permissions each Role grants, and its customers' data.
_Avoid_: tenant, reseller

**Brand**:
How a Provider's console looks and which parts of it are switched on: name, logo, theme, features. One Brand per Provider.
_Avoid_: white-label, skin

**Organization**:
A customer of a Provider. Its Members share the organization's API keys, usage and billing.
_Avoid_: account, team, workspace

## Access

**Member**:
A person in an Organization. Each Member has exactly one Role.
_Avoid_: user (except "demo user"), seat

**Role**:
A named set of Permissions, defined by the Provider. The set of Roles differs between Providers and can change at any time; the console only displays it.
_Avoid_: access level, user type

**Permission**:
One action a Member is allowed to take, such as creating, updating or revoking a key. The only thing the console decides access on, and the same thing the backend enforces.
_Avoid_: right, capability, scope

**Owner**:
The Role marking the Member who owns the Organization. Says nothing about Permissions by itself.
_Avoid_: superuser, admin
