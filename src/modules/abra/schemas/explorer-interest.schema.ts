import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ExplorerInterestDocument = HydratedDocument<ExplorerInterest>;

@Schema({ timestamps: true })
export class ExplorerInterest {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ required: true, trim: true })
  phoneWhatsapp: string;

  @Prop({ required: true, trim: true })
  countryOfResidence: string;

  @Prop({ required: true, trim: true })
  nationality: string;

  @Prop({ required: true, min: 18, max: 100 })
  age: number;

  @Prop({ required: true, trim: true })
  gender: string;

  @Prop({ required: true, trim: true })
  occupation: string;

  @Prop({ required: true, trim: true })
  whyJoin: string;

  @Prop({ required: true, trim: true })
  skillsExperience: string;

  @Prop({ required: true, trim: true })
  pictureUrl: string;

  @Prop({ trim: true })
  pictureStorageKey?: string;

  @Prop({ required: true, default: false })
  agreedToPrivacy: boolean;

  @Prop({ default: 'pending', enum: ['pending', 'paid', 'waived'] })
  paymentStatus: string;

  @Prop({ trim: true })
  paymentReference?: string;

  @Prop({ default: 1 })
  amountUsd: number;
}

export const ExplorerInterestSchema = SchemaFactory.createForClass(ExplorerInterest);
