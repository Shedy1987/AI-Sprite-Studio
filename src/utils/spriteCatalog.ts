export type CreatureCategory = 'farm_wild' | 'pet_variant' | 'ambient';
export type AnimationType = 'walk' | 'idle' | 'eat' | 'flap' | 'fly' | 'swim' | 'scuttle';

export interface CreatureDefinition {
  id: string;
  nameTr: string;
  category: CreatureCategory;
  description: string;
  extraPromptRule?: string;
  animations: {
    type: AnimationType;
    labelTr: string;
    filename: string;
    frames: 4 | 6;
    actionPrompt: string;
  }[];
}

export interface SpriteSheetSpec {
  id: string;
  creatureId: string;
  creatureNameTr: string;
  category: CreatureCategory;
  animationType: AnimationType;
  animationLabelTr: string;
  filename: string;
  frames: 4 | 6;
  frameSize: 256;
  width: number;
  height: number;
  animalDescription: string;
  extraPromptRule?: string;
  sheetPrompt: string;
}

export const COMMON_STYLE_PROMPT = `You are generating animal sprites for a cozy fantasy farming RPG. Rules for EVERY image in this chat:
- Pixel art, detailed hand-painted 32-bit style, crisp pixels, dark brown 1px outline, warm shading, light from the top-left.
- Side view slightly from above (3/4 view), the animal FACES RIGHT. Feet touch the bottom edge of the frame on the same pixel row in every frame.
- Fully TRANSPARENT background (real alpha PNG): no background color, no ground, no shadow, no text.
- Every frame is exactly 256x256 pixels. The animal fills at least 80% of the frame height and is horizontally centered in every frame.
- SPRITE SHEET = ONE horizontal row of equally spaced frames.
- The body must be fully FILLED with color (no hollow or see-through bodies).
- Same animal design, colors and proportions in every frame; only the pose changes.`;

export const PET_NEUTRAL_RULE =
  'neutral light grey fur with only soft white-grey shading so it can be tinted by color';

const STANDARD_ANIMALS: Array<{
  id: string;
  nameTr: string;
  description: string;
  category: 'farm_wild' | 'pet_variant';
  extraPromptRule?: string;
}> = [
  {
    id: 'cow',
    nameTr: 'İnek',
    category: 'farm_wild',
    description: 'black-and-white spotted dairy cow with pink nose and small horns',
  },
  {
    id: 'pig',
    nameTr: 'Domuz',
    category: 'farm_wild',
    description: 'pink farm pig with curly tail',
  },
  {
    id: 'chicken',
    nameTr: 'Tavuk',
    category: 'farm_wild',
    description: 'white hen with a red comb',
  },
  {
    id: 'sheep',
    nameTr: 'Koyun',
    category: 'farm_wild',
    description: 'fluffy white sheep with a grey face',
  },
  {
    id: 'goat',
    nameTr: 'Keçi',
    category: 'farm_wild',
    description: 'cream-colored goat with small horns and a little beard',
  },
  {
    id: 'horse',
    nameTr: 'At',
    category: 'farm_wild',
    description: 'brown horse with a dark mane and tail',
  },
  {
    id: 'donkey',
    nameTr: 'Eşek',
    category: 'farm_wild',
    description: 'grey donkey with long ears and a pale muzzle',
  },
  {
    id: 'alpaca',
    nameTr: 'Alpaka',
    category: 'farm_wild',
    description: 'fluffy cream alpaca with a long neck',
  },
  {
    id: 'duck',
    nameTr: 'Ördek',
    category: 'farm_wild',
    description: 'green-headed mallard duck',
  },
  {
    id: 'rabbit',
    nameTr: 'Tavşan',
    category: 'farm_wild',
    description: 'grey-white rabbit with long ears',
  },
  {
    id: 'cat',
    nameTr: 'Kedi',
    category: 'farm_wild',
    description: 'grey tabby cat with green eyes',
  },
  {
    id: 'dog',
    nameTr: 'Köpek',
    category: 'farm_wild',
    description: 'friendly brown-and-white farm dog',
  },
  {
    id: 'fox',
    nameTr: 'Tilki',
    category: 'farm_wild',
    description: 'orange red fox with a white-tipped bushy tail',
  },
  {
    id: 'wolf',
    nameTr: 'Kurt',
    category: 'farm_wild',
    description: 'grey wolf, lean, pale muzzle',
  },
  {
    id: 'bear',
    nameTr: 'Ayı',
    category: 'farm_wild',
    description: 'brown bear, big and heavy',
  },
  {
    id: 'boar',
    nameTr: 'Yaban Domuzu',
    category: 'farm_wild',
    description: 'dark brown wild boar with tusks and a bristly ridge',
  },
  {
    id: 'cat_pet',
    nameTr: 'Evcil Kedi (Boyanabilir)',
    category: 'pet_variant',
    description: 'domestic cat with green eyes',
    extraPromptRule: PET_NEUTRAL_RULE,
  },
  {
    id: 'dog_pet',
    nameTr: 'Evcil Köpek (Boyanabilir)',
    category: 'pet_variant',
    description: 'friendly farm dog',
    extraPromptRule: PET_NEUTRAL_RULE,
  },
];

const AMBIENT_CREATURES: CreatureDefinition[] = [
  {
    id: 'butterfly',
    nameTr: 'Kelebek',
    category: 'ambient',
    description: 'cozy fantasy meadow butterfly with warm patterned wings',
    animations: [
      {
        type: 'flap',
        labelTr: 'Kanat Çırpma (4 kare)',
        filename: 'butterfly.png',
        frames: 4,
        actionPrompt:
          'Sprite sheet of 4 frames (1024x256): a cozy fantasy meadow butterfly flapping its wings facing right, smooth wing-beat cycle from open to closed and back. Each frame must be 256x256 pixels, the creature fills at least 80% of the frame height.',
      },
    ],
  },
  {
    id: 'bird',
    nameTr: 'Kuş',
    category: 'ambient',
    description: 'small forest songbird with warm brown and cream plumage',
    animations: [
      {
        type: 'fly',
        labelTr: 'Uçma (6 kare)',
        filename: 'bird.png',
        frames: 6,
        actionPrompt:
          'Sprite sheet of 6 frames (1536x256): a small forest songbird with warm brown and cream plumage FLYING cycle facing right, full wing-beat upstroke and downstroke. Frame 6 flows back into frame 1 seamlessly. Each frame must be 256x256 pixels, the bird fills at least 80% of the frame height.',
      },
    ],
  },
  {
    id: 'fish_koi',
    nameTr: 'Koi Balığı',
    category: 'ambient',
    description: 'orange-and-white spotted koi fish',
    animations: [
      {
        type: 'swim',
        labelTr: 'Yüzme (4 kare)',
        filename: 'fish_koi.png',
        frames: 4,
        actionPrompt:
          'Sprite sheet of 4 frames (1024x256): an orange-and-white spotted koi fish SWIMMING facing right, gentle S-curve body and tail fin wave. Each frame must be 256x256 pixels, the fish fills at least 80% of the frame height.',
      },
    ],
  },
  {
    id: 'crab',
    nameTr: 'Yengeç',
    category: 'ambient',
    description: 'warm red-orange shore crab with small claws',
    animations: [
      {
        type: 'scuttle',
        labelTr: 'Yan Yürüme (4 kare)',
        filename: 'crab.png',
        frames: 4,
        actionPrompt:
          'Sprite sheet of 4 frames (1024x256): a warm red-orange shore crab SCUTTLING sideways facing right, alternating leg steps and subtle claw bob. Each frame must be 256x256 pixels, the crab fills at least 80% of the frame height.',
      },
    ],
  },
];

function buildAnimalPromptDescriptor(description: string, extraRule?: string): string {
  return extraRule ? `${description}, ${extraRule}` : description;
}

export const CREATURES: CreatureDefinition[] = [
  ...STANDARD_ANIMALS.map((animal): CreatureDefinition => {
    const fullDesc = buildAnimalPromptDescriptor(animal.description, animal.extraPromptRule);
    return {
      id: animal.id,
      nameTr: animal.nameTr,
      category: animal.category,
      description: animal.description,
      extraPromptRule: animal.extraPromptRule,
      animations: [
        {
          type: 'walk',
          labelTr: 'Yürüme (6 kare)',
          filename: `${animal.id}_walk.png`,
          frames: 6,
          actionPrompt: `Sprite sheet of 6 frames (1536x256): a ${fullDesc} WALKING cycle facing right. Legs move in a natural alternating gait, body bobs slightly, tail/ears move. Frame 6 flows back into frame 1 seamlessly. Each frame must be 256x256 pixels, the animal fills at least 80% of the frame height.`,
        },
        {
          type: 'idle',
          labelTr: 'Durma (4 kare)',
          filename: `${animal.id}_idle.png`,
          frames: 4,
          actionPrompt: `Sprite sheet of 4 frames (1024x256): the same ${fullDesc} STANDING still facing right, subtle idle animation: breathing, an ear twitch, a tail flick, a blink. Each frame must be 256x256 pixels, the animal fills at least 80% of the frame height.`,
        },
        {
          type: 'eat',
          labelTr: 'Yeme / Otlama (4 kare)',
          filename: `${animal.id}_eat.png`,
          frames: 4,
          actionPrompt: `Sprite sheet of 4 frames (1024x256): the same ${fullDesc} with its head lowered to the ground eating/grazing (birds pecking), head bobbing slightly. Each frame must be 256x256 pixels, the animal fills at least 80% of the frame height.`,
        },
      ],
    };
  }),
  ...AMBIENT_CREATURES,
];

export const ALL_SPRITE_SHEETS: SpriteSheetSpec[] = CREATURES.flatMap((creature) =>
  creature.animations.map((anim) => ({
    id: anim.filename.replace(/\.png$/i, ''),
    creatureId: creature.id,
    creatureNameTr: creature.nameTr,
    category: creature.category,
    animationType: anim.type,
    animationLabelTr: anim.labelTr,
    filename: anim.filename,
    frames: anim.frames,
    frameSize: 256 as const,
    width: anim.frames * 256,
    height: 256,
    animalDescription: creature.description,
    extraPromptRule: creature.extraPromptRule,
    sheetPrompt: anim.actionPrompt,
  }))
);

export function composeFullPrompt(
  commonStylePrompt: string,
  sheetPrompt: string
): string {
  return `${commonStylePrompt.trim()}\n\n${sheetPrompt.trim()}`;
}

export function getCategoryLabelTr(category: CreatureCategory): string {
  switch (category) {
    case 'farm_wild':
      return 'Çiftlik & Vahşi';
    case 'pet_variant':
      return 'Evcil Varyant';
    case 'ambient':
      return 'Küçük Canlılar';
  }
}
