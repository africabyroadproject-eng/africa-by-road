import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { AbraController } from './abra.controller';
import { AbraService } from './abra.service';
import { AdminAbraController } from './admin-abra.controller';
import { ContactEnquiry, ContactEnquirySchema } from './schemas/contact-enquiry.schema';
import { ExplorerInterest, ExplorerInterestSchema } from './schemas/explorer-interest.schema';
import { StorytellerInterest, StorytellerInterestSchema } from './schemas/storyteller-interest.schema';
import { UserStory, UserStorySchema } from './schemas/user-story.schema';
import { SupabaseStorageService } from './supabase-storage.service';

@Module({
  imports: [
    AuthModule,
    ConfigModule,
    JwtModule,
    MongooseModule.forFeature([
      { name: ExplorerInterest.name, schema: ExplorerInterestSchema },
      { name: StorytellerInterest.name, schema: StorytellerInterestSchema },
      { name: ContactEnquiry.name, schema: ContactEnquirySchema },
      { name: UserStory.name, schema: UserStorySchema },
    ]),
  ],
  controllers: [AbraController, AdminAbraController],
  providers: [AbraService, SupabaseStorageService],
  exports: [AbraService, SupabaseStorageService],
})
export class AbraModule {}
