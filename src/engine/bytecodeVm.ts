export const BytecodeOpcodes = {
  NOP: 0x0,
  SET: 0x1,
  ADD: 0x2,
  SUB: 0x3,
  SAY: 0x4,
  SPAWN: 0x5,
  MUL: 0x6,
  CMP: 0x7,
  JMP: 0x8,
  JZ: 0x9,
  LOAD: 0xa,
  STORE: 0xb,
  EMIT: 0xc,
  JNZ: 0xd,
  EXT: 0xe,
  END: 0xf
} as const;

export const BytecodeExtSubOps = {
  DIV: 0x0,
  MOD: 0x1,
  QMUL: 0x2,
  AND: 0x3,
  OR: 0x4,
  XOR: 0x5,
  SHL: 0x6,
  SHR: 0x7,
  CALL: 0x8,
  RET: 0x9
} as const;

const EXT_SUBOP_NAMES: Record<number, string> = {
  [BytecodeExtSubOps.DIV]: 'DIV',
  [BytecodeExtSubOps.MOD]: 'MOD',
  [BytecodeExtSubOps.QMUL]: 'QMUL',
  [BytecodeExtSubOps.AND]: 'AND',
  [BytecodeExtSubOps.OR]: 'OR',
  [BytecodeExtSubOps.XOR]: 'XOR',
  [BytecodeExtSubOps.SHL]: 'SHL',
  [BytecodeExtSubOps.SHR]: 'SHR',
  [BytecodeExtSubOps.CALL]: 'CALL',
  [BytecodeExtSubOps.RET]: 'RET'
};

const OPCODE_NAMES: Record<number, string> = {
  [BytecodeOpcodes.NOP]: 'NOP',
  [BytecodeOpcodes.SET]: 'SET',
  [BytecodeOpcodes.ADD]: 'ADD',
  [BytecodeOpcodes.SUB]: 'SUB',
  [BytecodeOpcodes.SAY]: 'SAY',
  [BytecodeOpcodes.SPAWN]: 'SPAWN',
  [BytecodeOpcodes.MUL]: 'MUL',
  [BytecodeOpcodes.CMP]: 'CMP',
  [BytecodeOpcodes.JMP]: 'JMP',
  [BytecodeOpcodes.JZ]: 'JZ',
  [BytecodeOpcodes.LOAD]: 'LOAD',
  [BytecodeOpcodes.STORE]: 'STORE',
  [BytecodeOpcodes.EMIT]: 'EMIT',
  [BytecodeOpcodes.JNZ]: 'JNZ',
  [BytecodeOpcodes.EXT]: 'EXT',
  [BytecodeOpcodes.END]: 'END'
};

export interface CompiledBytecode {
  instructions: number[];
  errors: string[];
  labels?: Record<string, number>;
}

export interface BytecodeVmResult {
  halted: boolean;
  steps: number;
  zeroFlag: boolean;
  registers: number[];
  memory: number[];
  log: string[];
}

export interface SeedWorldTile {
  x: number;
  y: number;
  kind: string;
}

export interface SeedWorldResult {
  seed: number;
  biome: string;
  difficulty: number;
  tiles: SeedWorldTile[];
}

export interface RlePackResult {
  header: string;
  originalBytes: number;
  packedBytes: number;
  ratioPct: number;
  bytes: Uint8Array;
}

const DEFAULT_MAX_RLE_UNPACK_BYTES = 2 * 1024 * 1024; // 2 MB cap prevents memory exhaustion bombs
const MBC1_MAGIC = [0x4d, 0x42, 0x43, 0x31] as const; // "MBC1"
const MAX_CALL_STACK_DEPTH = 8;

function clampInt32(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return val | 0;
}

export const BytecodeVm = {
  compileBytecode(source: string): CompiledBytecode {
    const rawLines = source
      .split(/\r?\n/)
      .map((l) => l.replace(/(\/\/|#).*$/, '').trim())
      .filter((l) => l.length > 0);

    const labels: Record<string, number> = {};
    const instrLines: { lineNum: number; text: string }[] = [];
    const errors: string[] = [];

    // Pass 1: Collect assembly labels ("LOOP:" or "LOOP: ADD 1")
    rawLines.forEach((line, idx) => {
      let rest = line;
      while (true) {
        const colonMatch = rest.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
        if (!colonMatch) break;
        const labelName = colonMatch[1].toUpperCase();
        if (Object.prototype.hasOwnProperty.call(labels, labelName)) {
          errors.push(`Line ${idx + 1}: duplicate label ${labelName}`);
        } else {
          labels[labelName] = instrLines.length;
        }
        rest = colonMatch[2].trim();
        if (!rest) return;
      }
      if (rest) {
        instrLines.push({ lineNum: idx + 1, text: rest });
      }
    });

    const words: number[] = [];

    // Pass 2: Assemble instructions and resolve jump/call symbols into 16-bit big-endian words
    instrLines.forEach(({ lineNum, text }) => {
      const parts = text.split(/\s+/);
      const opName = parts[0].toUpperCase();
      const rawArg = parts[1];

      const extSub = (Object.entries(EXT_SUBOP_NAMES).find(([, n]) => n === opName)?.[0]);
      if (extSub !== undefined) {
        const subCode = Number(extSub) & 0xf;
        let imm8 = 0;
        if (subCode === BytecodeExtSubOps.CALL && rawArg && !/^-?\d+$/.test(rawArg)) {
          const sym = rawArg.toUpperCase();
          if (!Object.prototype.hasOwnProperty.call(labels, sym)) {
            errors.push(`Line ${lineNum}: unknown label ${rawArg}`);
            return;
          }
          imm8 = labels[sym];
        } else if (rawArg !== undefined && /^-?\d+$/.test(rawArg)) {
          imm8 = parseInt(rawArg, 10);
        } else if (rawArg !== undefined) {
          errors.push(`Line ${lineNum}: invalid operand ${rawArg}`);
          return;
        }
        if (imm8 < 0 || imm8 > 0xff) {
          errors.push(`Line ${lineNum}: operand ${imm8} out of 8-bit extended range (0..255)`);
          return;
        }
        words.push(((BytecodeOpcodes.EXT & 0xf) << 12) | ((subCode & 0xf) << 8) | (imm8 & 0xff));
        return;
      }

      let arg = 0;
      if ((opName === 'JMP' || opName === 'JZ' || opName === 'JNZ') && rawArg && !/^-?\d+$/.test(rawArg)) {
        const sym = rawArg.toUpperCase();
        if (!Object.prototype.hasOwnProperty.call(labels, sym)) {
          errors.push(`Line ${lineNum}: unknown label ${rawArg}`);
          return;
        }
        arg = labels[sym];
      } else if (rawArg !== undefined && /^-?\d+$/.test(rawArg)) {
        arg = parseInt(rawArg, 10);
      } else if (rawArg !== undefined) {
        errors.push(`Line ${lineNum}: invalid operand ${rawArg}`);
        return;
      }

      if (arg < 0 || arg > 0x0fff) {
        errors.push(`Line ${lineNum}: operand ${arg} out of 12-bit range (0..4095)`);
        return;
      }

      let opCode: number;
      switch (opName) {
        case 'NOP':
          opCode = BytecodeOpcodes.NOP;
          break;
        case 'SET':
          opCode = BytecodeOpcodes.SET;
          break;
        case 'ADD':
          opCode = BytecodeOpcodes.ADD;
          break;
        case 'SUB':
          opCode = BytecodeOpcodes.SUB;
          break;
        case 'SAY':
          opCode = BytecodeOpcodes.SAY;
          break;
        case 'SPAWN':
          opCode = BytecodeOpcodes.SPAWN;
          break;
        case 'MUL':
          opCode = BytecodeOpcodes.MUL;
          break;
        case 'CMP':
          opCode = BytecodeOpcodes.CMP;
          break;
        case 'JMP':
          opCode = BytecodeOpcodes.JMP;
          break;
        case 'JZ':
          opCode = BytecodeOpcodes.JZ;
          break;
        case 'LOAD':
          opCode = BytecodeOpcodes.LOAD;
          break;
        case 'STORE':
          opCode = BytecodeOpcodes.STORE;
          break;
        case 'EMIT':
          opCode = BytecodeOpcodes.EMIT;
          break;
        case 'JNZ':
          opCode = BytecodeOpcodes.JNZ;
          break;
        case 'END':
        case 'HALT':
          opCode = BytecodeOpcodes.END;
          break;
        default:
          errors.push(`Line ${lineNum}: unknown opcode ${opName}`);
          return;
      }
      words.push(((opCode & 0xf) << 12) | (arg & 0x0fff));
    });

    return { instructions: words, errors, labels };
  },

  disassembleBytecode(instructions: number[]): string[] {
    return instructions.map((word, idx) => {
      const op = (word >>> 12) & 0xf;
      const arg = word & 0x0fff;
      const hex = (word & 0xffff).toString(16).toUpperCase().padStart(4, '0');
      if (op === BytecodeOpcodes.EXT) {
        const sub = (arg >>> 8) & 0xf;
        const imm8 = arg & 0xff;
        const subName = EXT_SUBOP_NAMES[sub] ?? `EXT_${sub}`;
        return `${idx.toString().padStart(2, '0')}: 0x${hex}  ${subName} ${imm8}`;
      }
      const name = OPCODE_NAMES[op] ?? `OP_${op}`;
      return `${idx.toString().padStart(2, '0')}: 0x${hex}  ${name} ${arg}`;
    });
  },

  encodeBinaryProgram(instructions: number[]): Uint8Array {
    const count = Math.min(4096, Math.max(0, instructions.length));
    // Format: "MBC1" (4) + instrCount u16 LE (2) + instructions u16 LE (count * 2) + fnv1a checksum u32 LE (4)
    const buf = new Uint8Array(6 + count * 2 + 4);
    buf[0] = MBC1_MAGIC[0];
    buf[1] = MBC1_MAGIC[1];
    buf[2] = MBC1_MAGIC[2];
    buf[3] = MBC1_MAGIC[3];
    buf[4] = count & 0xff;
    buf[5] = (count >>> 8) & 0xff;
    let hash = 0x811c9dc5;
    for (let i = 0; i < count; i++) {
      const w = instructions[i] & 0xffff;
      const lo = w & 0xff;
      const hi = (w >>> 8) & 0xff;
      buf[6 + i * 2] = lo;
      buf[6 + i * 2 + 1] = hi;
      hash ^= lo;
      hash = Math.imul(hash, 0x01000193) >>> 0;
      hash ^= hi;
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    const cOff = 6 + count * 2;
    buf[cOff] = hash & 0xff;
    buf[cOff + 1] = (hash >>> 8) & 0xff;
    buf[cOff + 2] = (hash >>> 16) & 0xff;
    buf[cOff + 3] = (hash >>> 24) & 0xff;
    return buf;
  },

  decodeBinaryProgram(bytes: Uint8Array): { valid: boolean; instructions: number[]; reason?: string } {
    if (!bytes || bytes.length < 10) {
      return { valid: false, instructions: [], reason: 'Binary bytecode container too short.' };
    }
    if (
      bytes[0] !== MBC1_MAGIC[0] ||
      bytes[1] !== MBC1_MAGIC[1] ||
      bytes[2] !== MBC1_MAGIC[2] ||
      bytes[3] !== MBC1_MAGIC[3]
    ) {
      return { valid: false, instructions: [], reason: 'Invalid MBC1 magic header.' };
    }
    const count = bytes[4] | (bytes[5] << 8);
    if (count > 4096 || bytes.length !== 6 + count * 2 + 4) {
      return { valid: false, instructions: [], reason: 'Container byte length mismatch.' };
    }
    const instructions = new Array<number>(count);
    let hash = 0x811c9dc5;
    for (let i = 0; i < count; i++) {
      const lo = bytes[6 + i * 2];
      const hi = bytes[6 + i * 2 + 1];
      instructions[i] = lo | (hi << 8);
      hash ^= lo;
      hash = Math.imul(hash, 0x01000193) >>> 0;
      hash ^= hi;
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    const cOff = 6 + count * 2;
    const storedHash =
      ((bytes[cOff] | (bytes[cOff + 1] << 8) | (bytes[cOff + 2] << 16) | (bytes[cOff + 3] << 24)) >>> 0);
    if (storedHash !== hash) {
      return { valid: false, instructions: [], reason: 'MBC1 checksum mismatch (corrupted bytecode).' };
    }
    return { valid: true, instructions };
  },

  runBytecodeVm(instructions: number[], maxSteps = 256): BytecodeVmResult {
    const regs = new Array<number>(16).fill(0);
    const memory = new Array<number>(64).fill(0);
    const callStack: number[] = [];
    const log: string[] = [];
    let pc = 0;
    let steps = 0;
    let halted = false;
    let zeroFlag = false;

    while (pc < instructions.length && steps < maxSteps) {
      const word = instructions[pc++];
      const op = (word >>> 12) & 0xf;
      const arg = word & 0x0fff;
      steps++;
      switch (op) {
        case BytecodeOpcodes.NOP:
          break;
        case BytecodeOpcodes.SET:
          regs[0] = clampInt32(arg);
          zeroFlag = regs[0] === 0;
          break;
        case BytecodeOpcodes.ADD:
          regs[0] = clampInt32(regs[0] + arg);
          zeroFlag = regs[0] === 0;
          break;
        case BytecodeOpcodes.SUB:
          regs[0] = clampInt32(regs[0] - arg);
          zeroFlag = regs[0] === 0;
          break;
        case BytecodeOpcodes.MUL:
          regs[0] = clampInt32(Math.imul(regs[0], arg));
          zeroFlag = regs[0] === 0;
          break;
        case BytecodeOpcodes.CMP:
          zeroFlag = regs[0] === arg;
          regs[3] = clampInt32(regs[0] - arg);
          break;
        case BytecodeOpcodes.JMP:
          pc = Math.min(instructions.length, Math.max(0, arg));
          break;
        case BytecodeOpcodes.JZ:
          if (zeroFlag) pc = Math.min(instructions.length, Math.max(0, arg));
          break;
        case BytecodeOpcodes.JNZ:
          if (!zeroFlag) pc = Math.min(instructions.length, Math.max(0, arg));
          break;
        case BytecodeOpcodes.LOAD:
          regs[0] = clampInt32(memory[arg % memory.length] ?? 0);
          zeroFlag = regs[0] === 0;
          break;
        case BytecodeOpcodes.STORE:
          memory[arg % memory.length] = clampInt32(regs[0]);
          break;
        case BytecodeOpcodes.SAY:
          regs[1] = arg;
          log.push(`SAY #${arg} (R0=${regs[0]})`);
          break;
        case BytecodeOpcodes.SPAWN:
          regs[2] = clampInt32(regs[2] + arg);
          log.push(`SPAWN entity x${arg} (total R2=${regs[2]})`);
          break;
        case BytecodeOpcodes.EMIT:
          regs[4] = arg;
          log.push(`EMIT event #${arg} (R0=${regs[0]})`);
          break;
        case BytecodeOpcodes.EXT: {
          const sub = (arg >>> 8) & 0xf;
          const imm8 = arg & 0xff;
          if (sub === BytecodeExtSubOps.DIV) {
            regs[0] = imm8 === 0 ? 0 : (regs[0] / imm8) | 0;
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.MOD) {
            regs[0] = imm8 === 0 ? 0 : (regs[0] % imm8) | 0;
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.QMUL) {
            // Q16.16 fixed-point multiply against Q8.8 scale factor (imm8 / 256 -> shift 8)
            regs[0] = clampInt32(Math.trunc((regs[0] * imm8) / 256));
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.AND) {
            regs[0] = regs[0] & imm8;
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.OR) {
            regs[0] = regs[0] | imm8;
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.XOR) {
            regs[0] = regs[0] ^ imm8;
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.SHL) {
            regs[0] = regs[0] << (imm8 & 0x1f);
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.SHR) {
            regs[0] = regs[0] >> (imm8 & 0x1f);
            zeroFlag = regs[0] === 0;
          } else if (sub === BytecodeExtSubOps.CALL) {
            if (callStack.length < MAX_CALL_STACK_DEPTH) {
              callStack.push(pc);
              pc = Math.min(instructions.length, Math.max(0, imm8));
            }
          } else if (sub === BytecodeExtSubOps.RET) {
            const retPc = callStack.pop();
            if (retPc !== undefined) {
              pc = Math.min(instructions.length, Math.max(0, retPc));
            }
          }
          break;
        }
        case BytecodeOpcodes.END:
          halted = true;
          pc = instructions.length;
          break;
      }
    }
    return { halted, steps, zeroFlag, registers: regs, memory, log };
  },

  createSeedRng(seed: number): () => number {
    let state = (seed | 0) === 0 ? 0x6d2b79f5 : seed | 0;
    return () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  },

  generateSeedWorld(seed: number): SeedWorldResult {
    const rng = this.createSeedRng(seed);
    const biomes = ['Desa Fajar', 'Jembatan Badai', 'Menara Kala'];
    const biome = biomes[Math.min(2, Math.max(0, Math.floor(rng() * biomes.length)))];
    const difficulty = 1 + Math.floor(rng() * 5);
    const tiles: SeedWorldTile[] = [];
    for (let i = 0; i < 12; i++) {
      let kind = 'platform';
      if (i === 0) kind = 'spawn';
      else if (i === 11) kind = 'gate';
      else if (rng() < 0.28) kind = 'shard';
      else if (rng() < 0.55) kind = 'enemy';
      tiles.push({ x: i * 64, y: 180 + Math.floor(rng() * 90), kind });
    }
    return { seed, biome, difficulty, tiles };
  },

  computeChecksum(text: string): string {
    let hash = 0x811c9dc5;
    const bytes = new TextEncoder().encode(text);
    for (let i = 0; i < bytes.length; i++) {
      hash ^= bytes[i] & 0xff;
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, '0');
  },

  packRleBytes(input: string): RlePackResult {
    const raw = new TextEncoder().encode(input);
    const out: number[] = [];
    const header = new TextEncoder().encode('MPAK7');
    header.forEach((b) => out.push(b));
    let i = 0;
    while (i < raw.length) {
      const b = raw[i];
      let run = 1;
      while (i + run < raw.length && raw[i + run] === b && run < 255) {
        run++;
      }
      out.push(run);
      out.push(b);
      i += run;
    }
    const packed = new Uint8Array(out);
    const ratioPct = raw.length === 0 ? 100 : Math.floor((packed.length * 100) / raw.length);
    return {
      header: 'MPAK7',
      originalBytes: raw.length,
      packedBytes: packed.length,
      ratioPct,
      bytes: packed
    };
  },

  unpackRleBytes(packed: Uint8Array, maxOutputBytes = DEFAULT_MAX_RLE_UNPACK_BYTES): string {
    if (!packed || packed.length < 5) return '';
    const magic = new TextDecoder().decode(packed.slice(0, 5));
    if (magic !== 'MPAK7') return '';
    const cap = Math.max(256, Math.min(16 * 1024 * 1024, Math.floor(maxOutputBytes)));
    let totalOut = 0;
    // Pass 1: validate decompressed size before allocating buffer (anti-RLE-bomb)
    for (let i = 5; i + 1 < packed.length; i += 2) {
      const count = packed[i] & 0xff;
      totalOut += count;
      if (totalOut > cap) return '';
    }
    const out = new Uint8Array(totalOut);
    let cursor = 0;
    for (let i = 5; i + 1 < packed.length; i += 2) {
      const count = packed[i] & 0xff;
      const value = packed[i + 1];
      out.fill(value, cursor, cursor + count);
      cursor += count;
    }
    return new TextDecoder().decode(out);
  },

  packTilesBase36(tiles: ArrayLike<number>): string {
    let out = '';
    let i = 0;
    while (i < tiles.length) {
      const rawVal = Number(tiles[i] ?? 0);
      const value = Number.isFinite(rawVal) ? Math.min(35, Math.max(0, Math.floor(rawVal))) : 0;
      let n = 1;
      while (i + n < tiles.length && Number(tiles[i + n] ?? 0) === value && n < 35) {
        n++;
      }
      out += n.toString(36) + value.toString(36);
      i += n;
    }
    return out;
  },

  unpackTilesBase36(packed: string, length: number): Uint8Array {
    const safeLen = Math.max(0, Math.min(16_384, Math.floor(length)));
    const tiles = new Uint8Array(safeLen);
    let i = 0;
    let cursor = 0;
    while (i + 1 < packed.length && cursor < safeLen) {
      const n = parseInt(packed[i] ?? '1', 36);
      const val = parseInt(packed[i + 1] ?? '0', 36);
      const count = Number.isFinite(n) ? Math.max(1, n) : 1;
      const id = Number.isFinite(val) ? Math.max(0, Math.min(255, val)) : 0;
      for (let k = 0; k < count && cursor < safeLen; k++) {
        tiles[cursor++] = id;
      }
      i += 2;
    }
    return tiles;
  }
};

export const MungilEngineApi = {
  runCommandSummary(command: string): string {
    const trimmed = command.trim();
    if (trimmed.startsWith('E.create')) return `Spawned entity via ${trimmed}`;
    if (trimmed.startsWith('E.move')) return `Displaced actor via ${trimmed}`;
    if (trimmed.startsWith('E.on')) return `Bound No-Code event rule via ${trimmed}`;
    if (trimmed.startsWith('E.playSound')) return `Triggered Web Audio SFX via ${trimmed}`;
    if (trimmed.startsWith('E.setMode')) return `Switched render pipeline via ${trimmed}`;
    if (trimmed.startsWith('E.setPhysics')) return `Applied physics profile via ${trimmed}`;
    if (trimmed.startsWith('E.cameraShake')) return `Queued camera impulse via ${trimmed}`;
    return `Executed MungilE command: ${trimmed}`;
  }
};
