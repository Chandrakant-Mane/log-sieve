import springBootRaw from '../../../samples/spring-boot-crash.log?raw';
import nodeApiRaw from '../../../samples/node-api-error.log?raw';
import envRaw from '../../../samples/production.env.example?raw';
import harRaw from '../../../samples/http-trace.har?raw';

export interface SampleLogPreset {
  id: 'spring-boot' | 'node-api' | 'env' | 'har';
  buttonLabel: string;
  description: string;
  content: string;
}

export const SAMPLE_LOG_PRESETS: readonly SampleLogPreset[] = [
  {
    id: 'spring-boot',
    buttonLabel: 'Spring Boot',
    description: 'Java stack trace with database link, Bearer JWT, API key, and IPs',
    content: springBootRaw,
  },
  {
    id: 'node-api',
    buttonLabel: 'Node API',
    description: 'JSON webhook payload, Redis link, Cookie, and signed URL',
    content: nodeApiRaw,
  },
  {
    id: 'env',
    buttonLabel: '.env Config',
    description: 'Environment config with database credentials, secrets, and email',
    content: envRaw,
  },
  {
    id: 'har',
    buttonLabel: 'HTTP Trace (HAR)',
    description: 'Browser HAR capture with Cookie, Authorization, and JSON body',
    content: harRaw,
  },
];
