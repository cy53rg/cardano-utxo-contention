export interface WorkloadOptions {
  seed?: number;
  userCount?: number;
}

export interface SimulationOptions {
  architecture?: "shared-global-utxo" | "partitioned-sharded-utxo";
  maxRetries?: number;
  shardCount?: number;
}

export declare function generateWorkload(options?: WorkloadOptions): {
  seed: number;
  userCount: number;
  actions: Array<Record<string, unknown>>;
};

export declare function simulateContention(
  workload: ReturnType<typeof generateWorkload>,
  options?: SimulationOptions
): Record<string, unknown>;

export declare function compareArchitectures(
  workload: ReturnType<typeof generateWorkload>,
  options?: Omit<SimulationOptions, "architecture">
): Record<string, unknown>;
