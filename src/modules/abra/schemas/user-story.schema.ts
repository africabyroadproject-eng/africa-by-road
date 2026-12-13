import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserStoryDocument = HydratedDocument<UserStory>;

@Schema({ timestamps: true })
export class UserStory {
  @Prop({ type: Types.ObjectId, ref: 'Tourist', required: true, index: true })
  author: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 180 })
  title: string;

  @Prop({ required: true, trim: true, maxlength: 100 })
  storyType: string;

  @Prop({ required: true, trim: true, maxlength: 100 })
  country: string;

  @Prop({ required: true, trim: true, maxlength: 140 })
  locationPin: string;

  @Prop({ required: true, trim: true, maxlength: 5000 })
  content: string;

  @Prop({ trim: true })
  imageUrl?: string;

  @Prop({ trim: true })
  voiceNoteUrl?: string;

  @Prop({ trim: true })
  videoUrl?: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Tourist' }], default: [] })
  likes: Types.ObjectId[];
}

export const UserStorySchema = SchemaFactory.createForClass(UserStory);
