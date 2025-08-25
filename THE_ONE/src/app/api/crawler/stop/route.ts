import { NextRequest, NextResponse } from 'next/server'
import { crawlerSessions } from '@/lib/crawler-sessions'

export async function POST(request: NextRequest) {
  try {
    const { sessionId } = await request.json()
    
    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID is required' }, { status: 400 })
    }
    
    const session = crawlerSessions.get(sessionId)
    
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    
    // Stop the crawler
    session.isRunning = false
    
    return NextResponse.json({ 
      message: 'Crawler stopped successfully',
      linksFound: session.links.length
    })
  } catch (error) {
    console.error('Error stopping crawler:', error)
    return NextResponse.json({ error: 'Failed to stop crawler' }, { status: 500 })
  }
}