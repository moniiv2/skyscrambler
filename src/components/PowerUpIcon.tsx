import React from 'react';
import {
  Shield,
  Magnet,
  Heart,
  EyeOff,
  Radio,
  Flame,
  Clock,
} from 'lucide-react';
import { PowerUpId } from '../types/game';

interface PowerUpIconProps {
  id: PowerUpId;
  className?: string;
}

export const PowerUpIcon: React.FC<PowerUpIconProps> = ({ id, className = 'w-5 h-5' }) => {
  switch (id) {
    case 'shield':
      return <Shield className={className} />;
    case 'coin_magnet':
      return <Magnet className={className} />;
    case 'extra_heart':
      return <Heart className={className} />;
    case 'invisibility':
      return <EyeOff className={className} />;
    case 'missile_protection':
      return <Radio className={className} />;
    case 'speed_boost':
      return <Flame className={className} />;
    case 'slow_motion':
      return <Clock className={className} />;
  }
};
