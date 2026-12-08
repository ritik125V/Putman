import { NextRequest, NextResponse } from 'next/server';
import {
  createTinyWorkflowEntry,
  parseWorkflowQueryString,
  resolveTinyWorkflowEntry,
} from '@/lib/tinyWorkflowCodec';

/** Upper bound for inbound workflow payloads (JSON body or query string). */
const MAX_WORKFLOW_PAYLOAD_BYTES = 256 * 1024;

function payloadTooLarge() {
  return NextResponse.json(
    { success: false, error: `Workflow payload exceeds ${MAX_WORKFLOW_PAYLOAD_BYTES / 1024} KB limit.` },
    { status: 413 }
  );
}

function resolveRequestOrigin(req: NextRequest): string {
  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'https';
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`.replace(/\/$/, '');
  }
  const host = req.headers.get('host');
  if (host) {
    const proto = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https';
    return `${proto}://${host}`.replace(/\/$/, '');
  }
  return req.nextUrl.origin.replace(/\/$/, '');
}

function buildTinyResponse(req: NextRequest, workflowPayload: any) {
  const { id, token, workflow } = createTinyWorkflowEntry(workflowPayload);
  const origin = resolveRequestOrigin(req);

  // On stateless multi-lambda serverless platforms (e.g. Vercel), embed the compact encrypted token so any instance can decrypt it.
  // On localhost / single-server deployments, return the clean 8-char Tiny URL (/i/<id>).
  const isStatelessServerless = process.env.VERCEL === '1';
  const shortPathUrl = `${origin}/i/${id}`;
  const compactTokenUrl = `${origin}/i/open?t=${token}`;
  const tinyUrl = isStatelessServerless ? compactTokenUrl : shortPathUrl;

  return NextResponse.json({
    success: true,
    id,
    tinyUrl,
    shortUrl: shortPathUrl,
    compactUrl: compactTokenUrl,
    workflowName: workflow.name,
    stepsCount: workflow.steps.length,
  });
}

/**
 * POST /api/import/tiny
 * Accepts workflow JSON in request body, compresses & encrypts it, and returns a clickable Tiny URL.
 */
export async function POST(req: NextRequest) {
  try {
    const declaredLength = Number(req.headers.get('content-length') || 0);
    if (declaredLength > MAX_WORKFLOW_PAYLOAD_BYTES) return payloadTooLarge();
    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_WORKFLOW_PAYLOAD_BYTES) return payloadTooLarge();
    const body = JSON.parse(rawBody);
    return buildTinyResponse(req, body);
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to compress and create tiny workflow URL.',
      },
      { status: 400 }
    );
  }
}

/**
 * GET /api/import/tiny
 * Dual-purpose handler:
 *  1. ?workflow=... or ?data=... (AI Agent query call) -> compresses, encrypts, returns { tinyUrl }
 *  2. ?id=... or ?t=... (Putman UI resolution) -> decrypts, decompresses, returns { workflow }
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const inboundQueryWorkflow = searchParams.get('workflow') || searchParams.get('data');

    if (inboundQueryWorkflow) {
      if (inboundQueryWorkflow.length > MAX_WORKFLOW_PAYLOAD_BYTES) return payloadTooLarge();
      const parsed = parseWorkflowQueryString(inboundQueryWorkflow);
      return buildTinyResponse(req, parsed);
    }

    const id = searchParams.get('id');
    const token = searchParams.get('t') || searchParams.get('token');

    const { workflow } = resolveTinyWorkflowEntry({ id, token });
    return NextResponse.json({
      success: true,
      workflow,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to resolve tiny workflow link.',
      },
      { status: 400 }
    );
  }
}
