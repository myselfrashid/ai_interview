import { NextResponse } from "next/server";

/** Prefer server-only vars; NEXT_PUBLIC_* supported for local .env compatibility. */
function getAzureConfig(): { key: string; region: string } | null {
  const key = process.env.NEXT_PUBLIC_AZURE_SPEECH_KEY?.trim();
  const region =
    process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION?.trim()?.toLowerCase();

  if (!key || !region) {
    return null;
  }
  return { key, region };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Neural voice short name, e.g. en-US-JennyNeural — override via body or env. */
const DEFAULT_VOICE = "en-IN-Diya:DragonHDLatestNeural";
const DEFAULT_STYLE = "Formal";

function readBodyString(body: unknown, key: string): string {
  if (
    body &&
    typeof body === "object" &&
    key in body &&
    typeof (body as Record<string, unknown>)[key] === "string"
  ) {
    return (body as Record<string, string>)[key].trim();
  }

  return "";
}

function normalizeSpeechStyle(style: string): string {
  const trimmed = style.trim();
  if (!trimmed || !/^[a-z0-9-]+$/i.test(trimmed)) {
    return DEFAULT_STYLE;
  }

  return trimmed.toLowerCase();
}

export async function POST(req: Request) {
  const config = getAzureConfig();
  if (!config) {
    return NextResponse.json(
      {
        error:
          "Missing Azure Speech config. Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION (server-only recommended).",
      },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const text = readBodyString(body, "text");

  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const voiceFromBody = readBodyString(body, "voice");
  const styleFromBody = readBodyString(body, "style");

  const voiceName = voiceFromBody || DEFAULT_VOICE;
  const langMatch = /^([a-z]{2}-[A-Z]{2})-/i.exec(voiceName);
  const xmlLang = langMatch ? langMatch[1] : "en-US";
  const style = normalizeSpeechStyle(styleFromBody);

  const ssml = `
  <speak version='1.0' 
  xmlns="http://www.w3.org/2001/10/synthesis"
  xmlns:mstts="https://www.w3.org/2001/mstts" 
  xml:lang='${escapeXml(xmlLang)}'>
  <voice xml:lang='${escapeXml(xmlLang)}' name='${escapeXml(voiceName)}'>
    <mstts:express-as style='${style}'>
      ${escapeXml(text)}
    </mstts:express-as>
  </voice>
</speak>`;

  const url = `https://${config.region}.tts.speech.microsoft.com/cognitiveservices/v1`;

  try {
    const azureRes = await fetch(url, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": config.key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-16khz-128kbitrate-mono-mp3",
        "User-Agent": "ai-interview",
      },
      body: ssml,
    });

    if (!azureRes.ok) {
      const detail = await azureRes.text();
      console.error("Azure Speech TTS failed:", azureRes.status, detail);
      return NextResponse.json(
        {
          error: "Azure Speech request failed",
          status: azureRes.status,
          detail: detail.slice(0, 2000),
        },
        {
          status:
            azureRes.status >= 400 && azureRes.status < 600
              ? azureRes.status
              : 502,
        },
      );
    }

    const audioBuffer = await azureRes.arrayBuffer();
    return new Response(audioBuffer, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Azure Speech request failed: " + String(error) },
      { status: 502 },
    );
  }
}
