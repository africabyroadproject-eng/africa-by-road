import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TokenPayload } from '../../common/interfaces/token-payload.interface';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { parsePaginationValue } from '../../common/utils/pagination';
import { AbraService } from './abra.service';
import { CreateContactEnquiryDto } from './dto/create-contact-enquiry.dto';
import { CreateExplorerInterestDto } from './dto/create-explorer-interest.dto';
import { CreateStorytellerInterestDto } from './dto/create-storyteller-interest.dto';

@ApiTags('ABRA Public Submissions')
@Controller('abra')
export class AbraController {
  constructor(private readonly abraService: AbraService) {}

  @Post('explorer-interest')
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Submit Potential Explorer expression of interest' })
  @UseInterceptors(
    FileInterceptor('picture', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async submitExplorerInterest(
    @Body() dto: CreateExplorerInterestDto,
    @UploadedFile() picture?: Express.Multer.File,
  ) {
    const data = await this.abraService.submitExplorerInterest(dto, picture);
    return {
      message: 'Explorer expression of interest submitted successfully.',
      data,
    };
  }

  @Post('storyteller-interest')
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Submit Storyteller registration / story proposal' })
  @UseInterceptors(
    FileInterceptor('media', {
      storage: memoryStorage(),
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  async submitStorytellerInterest(
    @Body() dto: CreateStorytellerInterestDto,
    @UploadedFile() media?: Express.Multer.File,
  ) {
    const data = await this.abraService.submitStorytellerInterest(dto, media);
    return {
      message: 'Storyteller submission received successfully.',
      data,
    };
  }

  @Get('my-stories')
  @ApiBearerAuth('bearerAuth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List storyteller submissions for the authenticated user email' })
  async getMyStories(@CurrentUser() user: TokenPayload) {
    const data = await this.abraService.getMyStories(user.email);
    return { message: 'My stories retrieved', data };
  }

  @Get('stories')
  @ApiBearerAuth('bearerAuth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List community user stories feed (write-ups, images, voice notes, video clips)' })
  async listStories(
    @CurrentUser() user: TokenPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.abraService.listUserStories(
      user.id,
      parsePaginationValue(page, 1, 100000),
      parsePaginationValue(limit, 20, 50),
      search,
    );
  }

  @Post('stories')
  @ApiBearerAuth('bearerAuth')
  @UseGuards(JwtAuthGuard)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Share a story with write-up, picture, voice note, and/or video clip (stored in Supabase)' })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'image', maxCount: 1 },
        { name: 'voiceNote', maxCount: 1 },
        { name: 'video', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: { fileSize: 50 * 1024 * 1024 },
      },
    ),
  )
  async createStory(
    @CurrentUser() user: TokenPayload,
    @Body()
    body: {
      title: string;
      storyType: string;
      country: string;
      locationPin: string;
      content: string;
    },
    @UploadedFiles()
    files?: {
      image?: Express.Multer.File[];
      voiceNote?: Express.Multer.File[];
      video?: Express.Multer.File[];
    },
  ) {
    const data = await this.abraService.createUserStory(user.id, body, files);
    return { message: 'Story published successfully', data };
  }

  @Post('stories/:id/like')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('bearerAuth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Toggle like on a user story' })
  async likeStory(@CurrentUser() user: TokenPayload, @Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.abraService.toggleStoryLike(id, user.id);
    return { message: data.liked ? 'Story liked' : 'Story unliked', data };
  }

  @Post('contact')
  @ApiOperation({ summary: 'Submit general, partnership, investor, or media enquiry' })
  async submitContactEnquiry(@Body() dto: CreateContactEnquiryDto) {
    const data = await this.abraService.submitContactEnquiry(dto);
    return {
      message: 'Your enquiry has been sent to the ABRA team.',
      data,
    };
  }
}
