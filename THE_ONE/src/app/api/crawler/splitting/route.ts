import { NextRequest, NextResponse } from 'next/server'
import { crawlerSessions } from '@/lib/crawler-sessions'

export async function POST(request: NextRequest) {
  try {
    const { sessionId, allowSplitting } = await request.json()
    
    if (!sessionId || typeof allowSplitting !== 'boolean') {
      return NextResponse.json({ 
        error: 'Session ID and allowSplitting boolean are required' 
      }, { status: 400 })
    }
    
    const session = crawlerSessions.get(sessionId)
    
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    
    const previousState = session.allowSplitting
    session.allowSplitting = allowSplitting
    
    return NextResponse.json({ 
      message: `Thread splitting ${allowSplitting ? 'enabled' : 'disabled'}`,
      previousState,
      currentState: session.allowSplitting,
      activeThreads: session.activeThreads,
      maxThreads: session.maxThreads
    })
  } catch (error) {
    console.error('Error controlling thread splitting:', error)
    return NextResponse.json({ error: 'Failed to control thread splitting' }, { status: 500 })
  }
}