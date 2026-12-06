// Cliente API de PakoCoin
// llamadas directas a nuestra API, sin dependencias externas

const API_BASE = `${import.meta.env.BASE_URL}api`;

// manejo del token jwt
const TOKEN_KEY = "***";

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// listeners de estado de sesion
type AuthListener = (user: { id: string; email: string } | null) => void;
const authListeners: AuthListener[] = [];
let cachedUser: { id: string; email: string } | null = null;

function notifyListeners(user: { id: string; email: string } | null) {
  cachedUser = user;
  authListeners.forEach((fn) => fn(user));
}

// funciones helper HTTP
async function request(path: string, options: RequestInit = {}): Promise<any> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    (err as any).status = res.status;
    throw err;
  }
  return data;
}

// tipos de datos q devuelve el server
interface Row {
  id: string;
  user_id: string;
  description?: string;
  amount?: number;
  category?: string;
  type?: string;
  date?: string;
  account_id?: string | null;
  category_id?: string | null;
  created_at?: string;
  name?: string;
  color?: string;
  icon?: string;
  initial_balance?: number;
  message?: string;
  [key: string]: any;
}

// builder de queries lazy
type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

class QueryBuilder {
  private table: string;
  private filters: Record<string, string> = {};
  private ordering: { column: string; ascending: boolean } | null = null;
  private _method: HttpMethod = "GET";
  private _body: Record<string, any> | null = null;
  private _pathId: string | null = null;

  constructor(table: string) {
    this.table = table;
  }

  select(_columns = "*"): this {
    this._method = "GET";
    return this;
  }

  insert(values: Record<string, any> | Record<string, any>[]): this {
    this._method = "POST";
    this._body = Array.isArray(values) ? values[0] : values;
    return this;
  }

  update(values: Record<string, any>): this {
    this._method = "PUT";
    this._body = values;
    return this;
  }

  delete(): this {
    this._method = "DELETE";
    return this;
  }

  eq(column: string, value: string | null): this {
    if (value !== null && value !== undefined) {
      if (
        column === "id" &&
        (this._method === "PUT" || this._method === "DELETE")
      ) {
        this._pathId = value;
      } else {
        this.filters[column] = value;
      }
    }
    return this;
  }

  order(column: string, opts?: { ascending: boolean }): this {
    this.ordering = { column, ascending: opts?.ascending ?? true };
    return this;
  }

  // interfaz thenable pa poder usar await
  then<TResult1 = { data: any; error: Error | null }, TResult2 = never>(
    resolve?:
      | ((value: {
          data: any;
          error: Error | null;
        }) => TResult1 | PromiseLike<TResult1>)
      | undefined
      | null,
    reject?:
      | ((reason: any) => TResult2 | PromiseLike<TResult2>)
      | undefined
      | null,
  ): Promise<TResult1 | TResult2> {
    return this._execute().then(resolve, reject);
  }

  private async _execute(): Promise<{ data: any; error: Error | null }> {
    try {
      const { _method, _body, _pathId, table, filters, ordering } = this;
      let path = `/${table}`;
      if (_pathId) path += `/${_pathId}`;

      // query string pa filtros y orden
      const params = new URLSearchParams();
      if (_method === "GET") {
        Object.entries(filters).forEach(([k, v]) => params.set(k, v));
        if (ordering) {
          params.set("_order", ordering.column);
          params.set("_dir", ordering.ascending ? "asc" : "desc");
        }
      }
      const qs = params.toString();
      if (qs) path += "?" + qs;

      const options: RequestInit = { method: _method };
      if (_body) options.body = JSON.stringify(_body);

      const result = await request(path, options);
      // Normalize: server siempre devuelve { data, error } o { user, session }
      if (result.data !== undefined) {
        return { data: result.data, error: null };
      }
      return { data: result, error: null };
    } catch (err) {
      return { data: null, error: err as Error };
    }
  }
}

// API de autenticacion
const auth = {
  async signUp({ email, password }: { email: string; password: string }) {
    const result = await request("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (result.session?.access_token) {
      setToken(result.session.access_token);
      notifyListeners(result.user);
    }
    return { data: result, error: null };
  },

  async signInWithPassword({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) {
    const result = await request("/auth/signin", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (result.session?.access_token) {
      setToken(result.session.access_token);
      notifyListeners(result.user);
    }
    return { data: result, error: null };
  },

  async signOut() {
    clearToken();
    notifyListeners(null);
    return { error: null };
  },

  async getSession() {
    const token = getToken();
    if (!token) return { data: { session: null }, error: null };
    try {
      const result = await request("/auth/session");
      notifyListeners(result.user);
      return {
        data: { session: { user: result.user, access_token: token } },
        error: null,
      };
    } catch {
      clearToken();
      notifyListeners(null);
      return { data: { session: null }, error: null };
    }
  },

  onAuthStateChange(
    callback: (
      _event: string,
      session: { user: { id: string; email: string } } | null,
    ) => void,
  ) {
    const listener: AuthListener = (user) => {
      callback("SIGNED_IN", user ? { user } : null);
    };
    authListeners.push(listener);
    return {
      data: {
        subscription: {
          unsubscribe: () => {
            const idx = authListeners.indexOf(listener);
            if (idx >= 0) authListeners.splice(idx, 1);
          },
        },
      },
    };
  },
};

// API publica (tablas)
function from(table: string): QueryBuilder {
  return new QueryBuilder(table);
}

// API de perfil de usuario
const user = {
  async getProfile() {
    return request("/user/profile");
  },
  async updateProfile(updates: { display_name?: string; email?: string }) {
    return request("/user/profile", {
      method: "PUT",
      body: JSON.stringify(updates),
    });
  },
  async changePassword(currentPassword: string, newPassword: string) {
    return request("/user/password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
  async getSettings() {
    return request("/user/settings");
  },
  async updateSettings(settings: {
    notifications_enabled?: boolean;
    theme?: string;
  }) {
    return request("/user/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    });
  },
  async getAppearance() {
    return request("/user/appearance");
  },
  async saveAppearance(a: unknown) {
    return request("/user/appearance", { method: "PUT", body: JSON.stringify(a) });
  },
  async deleteAccount(password: string) {
    return request("/user/account", {
      method: "DELETE",
      body: JSON.stringify({ password }),
    });
  },
};

export const api = { auth, from, user };

export type ApiUser = { id: string; email: string };
