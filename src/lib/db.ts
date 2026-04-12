import pg from 'pg';
const { Pool } = pg;

// Cache for tenant connection pools
const pools: Record<string, pg.Pool> = {};

export interface TenantConfig {
  id: number;
  name: string;
  hostname: string;
  db_config: {
    host: string;
    port: number;
    user: string;
    password?: string;
    database: string;
  };
  branding: {
    name: string;
    logoUrl?: string;
    faviconUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
  };
  modules: Record<string, boolean>;
}

/**
 * Gets or creates a connection pool for a specific tenant
 */
export async function getTenantPool(config: TenantConfig): Promise<pg.Pool> {
  const cacheKey = config.hostname;

  if (pools[cacheKey]) {
    return pools[cacheKey];
  }

  const pool = new Pool({
    host: config.db_config.host,
    port: config.db_config.port,
    user: config.db_config.user,
    password: config.db_config.password,
    database: config.db_config.database,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  pool.on('error', (err) => {
    if (process.env.NODE_ENV !== 'production') return;
    console.error(`Unexpected error on idle client for tenant ${config.name}`, err);
  });

  pools[cacheKey] = pool;
  return pool;
}

/**
 * Helper to execute a query on a tenant's database
 */
export async function queryTenant(config: TenantConfig, text: string, params?: any[]) {
  try {
    const pool = await getTenantPool(config);
    return await pool.query(text, params);
  } catch (error: any) {
    if (process.env.NODE_ENV !== 'production' && error.message.includes('ECONNREFUSED')) {
      console.warn(`Database connection refused for tenant ${config.name}. Returning mock data.`);
      
      // Return mock data based on the query
      if (text.toLowerCase().includes('from users')) {
        return { rows: [
          { id: 1, name: 'João Silva (Mock)', email: 'joao@example.com', role: 'patient' },
          { id: 2, name: 'Dr. Santos (Mock)', email: 'santos@example.com', role: 'doctor' }
        ] };
      }
      
      return { rows: [] };
    }
    throw error;
  }
}
