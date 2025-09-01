import { WebSocketServer } from './services/websocket-server';

const config = {
  port: 3002,
  corsOrigins: ['http://localhost:3000'],
  rateLimitRpm: 60,
  maxConnections: 1000
};

const server = new WebSocketServer(config);

server.start().then(() => {
  console.log('🔌 WebSocket Server running on port 3002');
  console.log('📡 Real-time events: ws://localhost:3002');
}).catch((error) => {
  console.error('Failed to start WebSocket server:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down WebSocket server...');
  server.stop().then(() => {
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('Shutting down WebSocket server...');
  server.stop().then(() => {
    process.exit(0);
  });
});