import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type StorytellerInterestDocument = HydratedDocument<StorytellerInterest>;

@Schema({ timestamps: true })
export class StorytellerInterest {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ required: true, trim: true })
  phoneWhatsapp: string;

  @Prop({ required: true, trim: true })
  country: string;

  @Prop({ required: true, trim: true })
  communityCity: string;

  @Prop({ required: true, trim: true })
  storyType: string;

  @Prop({ required: true, trim: true })
  storyDescription: string;

  @Prop({ trim: true })
  previousWorkLink?: string;

  @Prop({ trim: true })
  mediaUrl?: string;

  @Prop({ trim: true })
  mediaStorageKey?: string;

  @Prop({ required: true, default: false })
  agreedToTerms: boolean;
}

export const StorytellerInterestSchema = SchemaFactory.createForClass(StorytellerInterest);
