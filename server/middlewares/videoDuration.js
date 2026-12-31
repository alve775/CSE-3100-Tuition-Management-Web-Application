import { FilePathSource, Input, MP4, WEBM } from 'mediabunny'

// Reads from a video file how long it is, in whole seconds. Returns null if the file does
// not tell, for example because it is damaged. A lesson also works without its length.
export const readDuration = async (file) => {
    const input = new Input({ source: new FilePathSource(file), formats: [MP4, WEBM] });

    try {
        return Math.round(await input.computeDuration()) || null;
    } catch {
        return null;
    } finally {
        input.dispose(); // closes the file
    }
};
