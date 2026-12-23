import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

type Query = (sql: string, values?: any[]) => Promise<{ rows: Record<string, any>[] }>;

export function phoneCrypto(secret: string | undefined) {
  if (!secret || secret.length < 32) throw new Error("Defina PHONE_KEY com pelo menos 32 caracteres.");
  const key = createHash("sha256").update("cifra:" + secret).digest();
  const hashKey = createHash("sha256").update("busca:" + secret).digest();
  return {
    hash: (phone: string) => createHmac("sha256", hashKey).update(phone).digest("hex"),
    encrypt(phone: string) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const data = Buffer.concat([cipher.update(phone, "utf8"), cipher.final()]);
      return ["v1", ...[iv, cipher.getAuthTag(), data].map(b => b.toString("base64"))].join(":");
    },
    decrypt(value: string) {
      const [, iv, tag, data] = value.split(":").map(part => Buffer.from(part, "base64"));
      const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    }
  };
}

// Cifra os telefones gravados antes da migração 003.
export async function encryptOldPhones(query: Query, crypto: ReturnType<typeof phoneCrypto>) {
  const old = await query("select id, phone from clients where phone_hash is null");
  for (const row of old.rows) {
    await query("update clients set phone=$2, phone_hash=$3 where id=$1", [row.id, crypto.encrypt(row.phone), crypto.hash(row.phone)]);
  }
}
