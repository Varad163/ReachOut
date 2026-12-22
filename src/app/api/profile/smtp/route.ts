import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createTransport, smtpError } from '@/lib/mail';
import { encrypt } from '@/lib/encryption';

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { smtpEmail, smtpHost, smtpPort, smtpPassword } = await req.json();
    if (!smtpEmail || !smtpHost || !smtpPort || !smtpPassword) {
      return NextResponse.json({ error: 'All fields required' }, { status: 400 });
    }
    const host = smtpHost.trim().toLowerCase();
    const email = smtpEmail.trim();
    const port = Number(smtpPort);
    const encryptedPassword = encrypt(smtpPassword);
    if (host === 'smtp.gmail.com') {
      if (![465, 587].includes(port)) {
        return NextResponse.json({ error: 'Use port 465 or 587 for Gmail.' }, { status: 400 });
      }
      try {
        await createTransport({ email, host, port, password: encryptedPassword }).verify();
      } catch (error) {
        return NextResponse.json({ error: smtpError(error, host) }, { status: 400 });
      }
    }
    await prisma.user.update({
      where: { id: session.user.id },
      data: { smtpEmail: email, smtpHost: host, smtpPort: port, smtpPassword: encryptedPassword },
    });
    return NextResponse.json({ message: 'SMTP configured' });
  } catch (error) { 
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { smtpEmail: true, smtpHost: true, smtpPort: true },
    });
    return NextResponse.json(user);
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}