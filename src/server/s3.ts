import { settings } from './settings';

const LINK_EXPIRATION_SECONDS = 60 * 60;
// S3 allows 10,000 parts, so the default of 5 MB would stop at 50 GB.
const UPLOAD_PART_SIZE = 16 * 1024 * 1024;

export interface StoredFile {
    key: string;
    size: number;
    lastModified: string;
}

function getClient() {
    const { endpoint, ...credentials } = settings.s3Backup;
    return new Bun.S3Client({ ...credentials, endpoint: endpoint || undefined });
}

/** Newest first. */
export async function listFiles(): Promise<StoredFile[]> {
    const client = getClient();
    const files: StoredFile[] = [];
    let continuationToken: string | undefined;

    do {
        const page = await client.list({ continuationToken });
        for (const { key, size = 0, lastModified = '' } of page.contents ?? []) {
            files.push({ key, size, lastModified });
        }

        continuationToken = page.nextContinuationToken;
    } while (continuationToken);

    return files.sort((a, b) => Date.parse(b.lastModified) - Date.parse(a.lastModified));
}

export async function uploadFile(filePath: string, key: string) {
    await getClient().write(key, Bun.file(filePath), { partSize: UPLOAD_PART_SIZE });
}

export async function downloadFile(key: string, filePath: string) {
    await Bun.write(filePath, getClient().file(key));
}

export async function deleteFile(key: string) {
    await getClient().delete(key);
}

export function createDownloadLink(key: string): string {
    return getClient().presign(key, { expiresIn: LINK_EXPIRATION_SECONDS });
}
