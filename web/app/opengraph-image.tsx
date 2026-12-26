import { preview } from "@/lib/og";

export { contentType, size } from "@/lib/og";
export const alt = "Did humans hear it?";

export default () => preview("Did humans hear it?", "Play a voice. Say what you heard.");
