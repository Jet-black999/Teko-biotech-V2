import type { Profile } from './model';

export const presentationProfiles: Profile[] = [
  {
    id: 'soil-moisture', version: 1, label: 'Umidade do solo',
    description: 'Percentual de umidade na escala calibrada para o sensor.',
    kind: 'numeric', unit: '%', decimals: 1, domain: [0, 100]
  },
  {
    id: 'air-temperature', version: 1, label: 'Temperatura do ar',
    description: 'Temperatura do ar em graus Celsius no ponto de coleta.',
    kind: 'numeric', unit: '°C', decimals: 1
  },
  {
    id: 'air-humidity', version: 1, label: 'Umidade do ar',
    description: 'Umidade relativa do ar no ponto de coleta.',
    kind: 'numeric', unit: '%', decimals: 1, domain: [0, 100]
  },
  {
    id: 'rain-detected', version: 1, label: 'Detecção de chuva',
    description: 'Estado de detecção de gotas no sensor de chuva.',
    kind: 'boolean', labels: { yes: 'Chuva detectada', no: 'Sem chuva' }
  }
];

export const profiles: Profile[] = [{
  id: 'signal-demo',
  version: 1,
  label: 'Sinal demonstrativo',
  description: 'Índice fictício do canal de demonstração. Não indica nível de água, sensor convencional ou estado real do caule.',
  kind: 'numeric',
  unit: '%',
  decimals: 1,
  domain: [0, 100]
}, {
  id: 'temperature-demo',
  version: 1,
  label: 'Temperatura demonstrativa',
  description: 'Exemplo de outra unidade e escala, incluindo valores negativos.',
  kind: 'numeric',
  unit: '°C',
  decimals: 1,
  domain: [-10, 40]
}, {
  id: 'class-demo',
  version: 1,
  label: 'Classificação demonstrativa',
  description: 'Categorias de exemplo, sem interpretação de qualidade da água.',
  kind: 'categorical',
  choices: {
    a: {
      label: 'Classe A',
      symbol: '●'
    },
    b: {
      label: 'Classe B',
      symbol: '◆'
    },
    c: {
      label: 'Classe C',
      symbol: '▲'
    }
  }
}, {
  id: 'event-demo',
  version: 1,
  label: 'Detecção demonstrativa',
  description: 'Exemplo de resultado lógico. Não representa um analito definido.',
  kind: 'boolean',
  labels: {
    yes: 'Evento detectado',
    no: 'Evento não detectado'
  }
}];
