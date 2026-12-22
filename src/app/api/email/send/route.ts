import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmail, smtpError } from '@/lib/mail';
import { extractEmails } from '@/utils/emailExtractor';

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { emails, subject, body, mode, input, isManual } = await req.json();

      if (!emails || !subject || !body) {
        return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
      }

      // If AI mode → require mode and input
      if (!isManual && (!mode || !input)) {
        return NextResponse.json({ error: 'AI generation data missing' }, { status: 400 });
      }
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        smtpEmail: true,
        smtpHost: true,
        smtpPort: true,
        smtpPassword: true,
        resumePdfUrl: true,
      },
    });

    if (!user?.smtpEmail || !user?.smtpHost || !user?.smtpPort || !user?.smtpPassword) {
      return NextResponse.json({ error: 'Configure SMTP first' }, { status: 400 });
    }

    const smtpConfig = {
      email: user.smtpEmail,
      host: user.smtpHost,
      port: user.smtpPort,
      password: user.smtpPassword,
    };

    if (!user.resumePdfUrl) {
      return NextResponse.json({ error: 'Upload a PDF resume in your profile before sending.' }, { status: 400 });
    }

    let resumeBuffer: Buffer;
    try {
      const response = await fetch(user.resumePdfUrl, {
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('Resume download failed');
      resumeBuffer = Buffer.from(await response.arrayBuffer());
      if (!resumeBuffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
        throw new Error('Invalid PDF');
      }
    } catch {
      return NextResponse.json({
        error: 'Could not attach your resume. Try again or upload a new PDF in your profile.',
      }, { status: 502 });
    }

    const emailList = extractEmails(emails);
    if (!emailList.length) {
      return NextResponse.json({ error: 'Enter a valid recipient email.' }, { status: 400 });
    }
    const results = [];
    let authFailure: string | undefined;
    for (const email of emailList) {
      let failure = authFailure;
      if (!failure) {
        try {
          await sendEmail(smtpConfig, email, subject, body, resumeBuffer);
        } catch (error) {
          failure = smtpError(error, smtpConfig.host);
          if ((error as { code?: string })?.code === 'EAUTH') authFailure = failure;
        }
      }
      const status = failure ? 'FAILED' : 'SENT';
      results.push({ email, status, error: failure });
      try {
        await prisma.emailLog.create({
          data: {
            userId: session.user.id,
            recruiterEmail: email,
            subject,
            body,
            generationMode: isManual ? 'MANUAL' : mode,
            role: !isManual && mode === 'ROLE_BASED' ? input : null,
            jobDescription: !isManual && mode === 'JD_BASED' ? input : null,
            status,
            errorMessage: failure,
          },
        });
      } catch {
        // A logging failure must not prompt a duplicate delivery.
        console.error('Failed to record email status');
      }
    }

    if (results.every(result => result.status === 'FAILED')) {
      return NextResponse.json({ error: results[0].error, results }, { status: 502 });
    }
    return NextResponse.json({ results });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Send failed' }, { status: 500 });
  }
}
