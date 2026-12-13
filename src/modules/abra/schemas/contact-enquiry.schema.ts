import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ContactEnquiryDocument = HydratedDocument<ContactEnquiry>;

@Schema({ timestamps: true })
export class ContactEnquiry {
  @Prop({ required: true, enum: ['general', 'partnership', 'investor', 'media'], default: 'general', index: true })
  enquiryType: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ trim: true })
  organization?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ required: true, trim: true })
  subject: string;

  @Prop({ required: true, trim: true })
  message: string;
}

export const ContactEnquirySchema = SchemaFactory.createForClass(ContactEnquiry);
