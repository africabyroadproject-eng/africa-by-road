import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { UploadApiResponse, v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { EmailService } from '../auth/services/email.service';
import { CreateContactEnquiryDto } from './dto/create-contact-enquiry.dto';
import { CreateExplorerInterestDto } from './dto/create-explorer-interest.dto';
import { CreateStorytellerInterestDto } from './dto/create-storyteller-interest.dto';
import { ContactEnquiry, ContactEnquiryDocument } from './schemas/contact-enquiry.schema';
import { ExplorerInterest, ExplorerInterestDocument } from './schemas/explorer-interest.schema';
import { StorytellerInterest, StorytellerInterestDocument } from './schemas/storyteller-interest.schema';
import { UserStory, UserStoryDocument } from './schemas/user-story.schema';
import { SupabaseStorageService } from './supabase-storage.service';

const ALLOWED_MEDIA_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
]);

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

@Injectable()
export class AbraService {
  private readonly logger = new Logger(AbraService.name);
  private readonly cloudinaryConfigured: boolean;
  private readonly notificationRecipient: string;

  constructor(
    @InjectModel(ExplorerInterest.name) private readonly explorerModel: Model<ExplorerInterestDocument>,
    @InjectModel(StorytellerInterest.name) private readonly storytellerModel: Model<StorytellerInterestDocument>,
    @InjectModel(ContactEnquiry.name) private readonly enquiryModel: Model<ContactEnquiryDocument>,
    @InjectModel(UserStory.name) private readonly userStoryModel: Model<UserStoryDocument>,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly supabaseStorage: SupabaseStorageService,
  ) {
    const cloudName = configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = configService.get<string>('CLOUDINARY_API_SECRET');
    this.cloudinaryConfigured = Boolean(cloudName && apiKey && apiSecret);
    if (this.cloudinaryConfigured) {
      cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    }
    this.notificationRecipient =
      configService.get<string>('ABRA_NOTIFICATION_EMAIL') || 'africabyroadproject@gmail.com';
  }

  private async uploadMedia(
    file: Express.Multer.File,
    folder: string,
  ): Promise<{ url: string; storageKey: string }> {
    if (!ALLOWED_MEDIA_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, WebP images or MP4/MOV videos are allowed');
    }

    if (!this.cloudinaryConfigured) {
      throw new BadRequestException('Media upload storage is not configured; please provide a media URL instead');
    }

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'auto',
          folder: `africa-by-road/abra/${folder}`,
          public_id: `${folder}-${randomUUID()}`,
          use_filename: false,
        },
        (error, uploadResult) => {
          if (error || !uploadResult) reject(error || new Error('Upload failed'));
          else resolve(uploadResult);
        },
      );
      stream.end(file.buffer);
    });

    return {
      url: result.secure_url,
      storageKey: result.public_id,
    };
  }

  async submitExplorerInterest(
    dto: CreateExplorerInterestDto,
    pictureFile?: Express.Multer.File,
  ) {
    if (!dto.agreedToPrivacy) {
      throw new BadRequestException('You must agree to the privacy policy to register your interest');
    }

    let pictureUrl = (dto.pictureUrl || '').trim();
    let pictureStorageKey: string | undefined;

    if (pictureFile) {
      const uploaded = await this.uploadMedia(pictureFile, 'explorers');
      pictureUrl = uploaded.url;
      pictureStorageKey = uploaded.storageKey;
    }

    if (!pictureUrl) {
      throw new BadRequestException('A picture upload or picture URL is required');
    }

    const created = await this.explorerModel.create({
      fullName: dto.fullName.trim(),
      email: dto.email.trim().toLowerCase(),
      phoneWhatsapp: dto.phoneWhatsapp.trim(),
      countryOfResidence: dto.countryOfResidence.trim(),
      nationality: dto.nationality.trim(),
      age: dto.age,
      gender: dto.gender.trim(),
      occupation: dto.occupation.trim(),
      whyJoin: dto.whyJoin.trim(),
      skillsExperience: dto.skillsExperience.trim(),
      pictureUrl,
      pictureStorageKey,
      agreedToPrivacy: true,
      paymentStatus: dto.paymentReference ? 'paid' : 'pending',
      paymentReference: dto.paymentReference?.trim() || undefined,
      amountUsd: 1,
    });

    await this.emailService.sendNotificationEmail(
      this.notificationRecipient,
      `New ABRA Explorer Registration: ${created.fullName}`,
      `<h2>New Explorer Expression of Interest</h2>
       <p><strong>Name:</strong> ${created.fullName}</p>
       <p><strong>Email:</strong> ${created.email}</p>
       <p><strong>Phone/WhatsApp:</strong> ${created.phoneWhatsapp}</p>
       <p><strong>Country of Residence:</strong> ${created.countryOfResidence}</p>
       <p><strong>Nationality:</strong> ${created.nationality}</p>
       <p><strong>Age / Gender:</strong> ${created.age} / ${created.gender}</p>
       <p><strong>Occupation:</strong> ${created.occupation}</p>
       <p><strong>Why Join:</strong> ${created.whyJoin}</p>
       <p><strong>Skills & Experience:</strong> ${created.skillsExperience}</p>
       <p><strong>Picture:</strong> <a href="${created.pictureUrl}">${created.pictureUrl}</a></p>`,
      `New ABRA Explorer Registration: ${created.fullName} (${created.email}, ${created.countryOfResidence})`,
    );

    this.logger.log(`Explorer interest recorded for ${created.email}`);
    return created;
  }

  async submitStorytellerInterest(
    dto: CreateStorytellerInterestDto,
    mediaFile?: Express.Multer.File,
  ) {
    if (!dto.agreedToTerms) {
      throw new BadRequestException('You must agree to the submission terms');
    }

    let mediaUrl = (dto.mediaUrl || '').trim() || undefined;
    let mediaStorageKey: string | undefined;

    if (mediaFile) {
      const uploaded = await this.uploadMedia(mediaFile, 'storytellers');
      mediaUrl = uploaded.url;
      mediaStorageKey = uploaded.storageKey;
    }

    const created = await this.storytellerModel.create({
      fullName: dto.fullName.trim(),
      email: dto.email.trim().toLowerCase(),
      phoneWhatsapp: dto.phoneWhatsapp.trim(),
      country: dto.country.trim(),
      communityCity: dto.communityCity.trim(),
      storyType: dto.storyType.trim(),
      storyDescription: dto.storyDescription.trim(),
      previousWorkLink: dto.previousWorkLink?.trim() || undefined,
      mediaUrl,
      mediaStorageKey,
      agreedToTerms: true,
    });

    await this.emailService.sendNotificationEmail(
      this.notificationRecipient,
      `New ABRA Storyteller Submission: ${created.fullName}`,
      `<h2>New Storyteller Registration</h2>
       <p><strong>Name:</strong> ${created.fullName}</p>
       <p><strong>Email:</strong> ${created.email}</p>
       <p><strong>Phone/WhatsApp:</strong> ${created.phoneWhatsapp}</p>
       <p><strong>Country / Community:</strong> ${created.country} — ${created.communityCity}</p>
       <p><strong>Story Type:</strong> ${created.storyType}</p>
       <p><strong>Description:</strong> ${created.storyDescription}</p>
       ${created.previousWorkLink ? `<p><strong>Previous Work:</strong> ${created.previousWorkLink}</p>` : ''}
       ${created.mediaUrl ? `<p><strong>Media:</strong> ${created.mediaUrl}</p>` : ''}`,
      `New ABRA Storyteller Submission: ${created.fullName} (${created.email}, ${created.country})`,
    );

    this.logger.log(`Storyteller interest recorded for ${created.email}`);
    return created;
  }

  async getMyStories(email: string) {
    const normalized = email.trim().toLowerCase();
    return this.storytellerModel.find({ email: normalized }).sort({ createdAt: -1 }).lean();
  }

  async createUserStory(
    userId: string,
    body: {
      title: string;
      storyType: string;
      country: string;
      locationPin: string;
      content: string;
    },
    files?: {
      image?: Express.Multer.File[];
      voiceNote?: Express.Multer.File[];
      video?: Express.Multer.File[];
    },
  ) {
    if (!body.title?.trim() || !body.content?.trim() || !body.country?.trim() || !body.locationPin?.trim()) {
      throw new BadRequestException('Title, country, location pin, and story write-up are required');
    }

    const imageFile = files?.image?.[0];
    const voiceFile = files?.voiceNote?.[0];
    const videoFile = files?.video?.[0];

    const [imageUrl, voiceNoteUrl, videoUrl] = await Promise.all([
      imageFile ? this.supabaseStorage.uploadStoryMedia(imageFile, userId, 'image') : Promise.resolve(undefined),
      voiceFile ? this.supabaseStorage.uploadStoryMedia(voiceFile, userId, 'voiceNote') : Promise.resolve(undefined),
      videoFile ? this.supabaseStorage.uploadStoryMedia(videoFile, userId, 'video') : Promise.resolve(undefined),
    ]);

    const created = await this.userStoryModel.create({
      author: new Types.ObjectId(userId),
      title: body.title.trim(),
      storyType: (body.storyType || 'Personal & Community Story').trim(),
      country: body.country.trim(),
      locationPin: body.locationPin.trim(),
      content: body.content.trim(),
      imageUrl,
      voiceNoteUrl,
      videoUrl,
      likes: [],
    });

    return this.userStoryModel
      .findById(created._id)
      .populate('author', 'firstName lastName pathway nationality country city')
      .lean();
  }

  async listUserStories(viewerId: string, page = 1, limit = 20, search?: string) {
    const filter: Record<string, unknown> = {};
    if (search?.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: regex },
        { content: regex },
        { country: regex },
        { locationPin: regex },
        { storyType: regex },
      ];
    }
    const skip = (page - 1) * limit;
    const [total, docs] = await Promise.all([
      this.userStoryModel.countDocuments(filter),
      this.userStoryModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('author', 'firstName lastName pathway nationality country city')
        .lean(),
    ]);

    const data = docs.map((d) => {
      const likes = Array.isArray(d.likes) ? d.likes : [];
      return {
        ...d,
        likeCount: likes.length,
        likedByMe: likes.some((id) => String(id) === viewerId),
      };
    });

    return { total, page, limit, totalPages: Math.ceil(total / limit) || 1, data };
  }

  async toggleStoryLike(storyId: string, userId: string) {
    const story = await this.userStoryModel.findById(storyId);
    if (!story) {
      throw new BadRequestException('Story not found');
    }
    const userOid = new Types.ObjectId(userId);
    const idx = story.likes.findIndex((id) => String(id) === userId);
    let liked = false;
    if (idx === -1) {
      story.likes.push(userOid);
      liked = true;
    } else {
      story.likes.splice(idx, 1);
      liked = false;
    }
    await story.save();
    return { liked, likeCount: story.likes.length };
  }

  async submitContactEnquiry(dto: CreateContactEnquiryDto) {
    const created = await this.enquiryModel.create({
      enquiryType: dto.enquiryType,
      fullName: dto.fullName.trim(),
      email: dto.email.trim().toLowerCase(),
      organization: dto.organization?.trim() || undefined,
      phone: dto.phone?.trim() || undefined,
      subject: dto.subject.trim(),
      message: dto.message.trim(),
    });

    await this.emailService.sendNotificationEmail(
      this.notificationRecipient,
      `[${created.enquiryType.toUpperCase()}] ABRA Contact Enquiry: ${created.subject}`,
      `<h2>New ABRA ${created.enquiryType} Enquiry</h2>
       <p><strong>Name:</strong> ${created.fullName}</p>
       <p><strong>Email:</strong> ${created.email}</p>
       ${created.organization ? `<p><strong>Organization:</strong> ${created.organization}</p>` : ''}
       ${created.phone ? `<p><strong>Phone:</strong> ${created.phone}</p>` : ''}
       <p><strong>Subject:</strong> ${created.subject}</p>
       <p><strong>Message:</strong></p><p>${created.message}</p>`,
      `New ABRA ${created.enquiryType} Enquiry from ${created.fullName} (${created.email}): ${created.subject}`,
    );

    this.logger.log(`Contact enquiry (${created.enquiryType}) recorded from ${created.email}`);
    return created;
  }

  async listExplorers(page = 1, limit = 25, search?: string) {
    const filter: Record<string, unknown> = {};
    if (search?.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: regex }, { email: regex }, { countryOfResidence: regex }, { nationality: regex }];
    }
    const skip = (page - 1) * limit;
    const [total, data] = await Promise.all([
      this.explorerModel.countDocuments(filter),
      this.explorerModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    return { total, page, limit, totalPages: Math.ceil(total / limit) || 1, data };
  }

  async exportExplorersCsv(): Promise<string> {
    const rows = await this.explorerModel.find().sort({ createdAt: -1 }).lean();
    const headers = [
      'ID',
      'Full Name',
      'Email',
      'Phone/WhatsApp',
      'Country of Residence',
      'Nationality',
      'Age',
      'Gender',
      'Occupation',
      'Why Join',
      'Skills & Experience',
      'Picture URL',
      'Payment Status',
      'Submitted At',
    ];
    return toCsv(
      headers,
      rows.map((r) => [
        r._id,
        r.fullName,
        r.email,
        r.phoneWhatsapp,
        r.countryOfResidence,
        r.nationality,
        r.age,
        r.gender,
        r.occupation,
        r.whyJoin,
        r.skillsExperience,
        r.pictureUrl,
        r.paymentStatus,
        (r as { createdAt?: Date }).createdAt?.toISOString() ?? '',
      ]),
    );
  }

  async listStorytellers(page = 1, limit = 25, search?: string) {
    const filter: Record<string, unknown> = {};
    if (search?.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: regex }, { email: regex }, { country: regex }, { storyType: regex }];
    }
    const skip = (page - 1) * limit;
    const [total, data] = await Promise.all([
      this.storytellerModel.countDocuments(filter),
      this.storytellerModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    return { total, page, limit, totalPages: Math.ceil(total / limit) || 1, data };
  }

  async exportStorytellersCsv(): Promise<string> {
    const rows = await this.storytellerModel.find().sort({ createdAt: -1 }).lean();
    const headers = [
      'ID',
      'Full Name',
      'Email',
      'Phone/WhatsApp',
      'Country',
      'Community/City',
      'Story Type',
      'Story Description',
      'Previous Work Link',
      'Media URL',
      'Submitted At',
    ];
    return toCsv(
      headers,
      rows.map((r) => [
        r._id,
        r.fullName,
        r.email,
        r.phoneWhatsapp,
        r.country,
        r.communityCity,
        r.storyType,
        r.storyDescription,
        r.previousWorkLink ?? '',
        r.mediaUrl ?? '',
        (r as { createdAt?: Date }).createdAt?.toISOString() ?? '',
      ]),
    );
  }

  async listEnquiries(page = 1, limit = 25, enquiryType?: string) {
    const filter: Record<string, unknown> = {};
    if (enquiryType && enquiryType !== 'all') {
      filter.enquiryType = enquiryType;
    }
    const skip = (page - 1) * limit;
    const [total, data] = await Promise.all([
      this.enquiryModel.countDocuments(filter),
      this.enquiryModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    return { total, page, limit, totalPages: Math.ceil(total / limit) || 1, data };
  }

  async exportEnquiriesCsv(): Promise<string> {
    const rows = await this.enquiryModel.find().sort({ createdAt: -1 }).lean();
    const headers = ['ID', 'Type', 'Full Name', 'Email', 'Organization', 'Phone', 'Subject', 'Message', 'Submitted At'];
    return toCsv(
      headers,
      rows.map((r) => [
        r._id,
        r.enquiryType,
        r.fullName,
        r.email,
        r.organization ?? '',
        r.phone ?? '',
        r.subject,
        r.message,
        (r as { createdAt?: Date }).createdAt?.toISOString() ?? '',
      ]),
    );
  }
}
