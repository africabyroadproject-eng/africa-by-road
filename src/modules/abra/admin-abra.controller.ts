import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminAuthGuard } from '../../common/guards/admin-auth.guard';
import { parsePaginationValue } from '../../common/utils/pagination';
import { AbraService } from './abra.service';

@ApiTags('Admin ABRA Submissions')
@ApiBearerAuth('bearerAuth')
@UseGuards(AdminAuthGuard)
@Controller('admin/abra')
export class AdminAbraController {
  constructor(private readonly abraService: AbraService) {}

  @Get('explorers')
  @ApiOperation({ summary: 'List explorer interest submissions' })
  async listExplorers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.abraService.listExplorers(
      parsePaginationValue(page, 1, 100000),
      parsePaginationValue(limit, 25, 100),
      search,
    );
  }

  @Get('explorers/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="abra-explorers.csv"')
  @ApiOperation({ summary: 'Export explorer submissions as CSV' })
  async exportExplorers() {
    return this.abraService.exportExplorersCsv();
  }

  @Get('storytellers')
  @ApiOperation({ summary: 'List storyteller submissions' })
  async listStorytellers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.abraService.listStorytellers(
      parsePaginationValue(page, 1, 100000),
      parsePaginationValue(limit, 25, 100),
      search,
    );
  }

  @Get('storytellers/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="abra-storytellers.csv"')
  @ApiOperation({ summary: 'Export storyteller submissions as CSV' })
  async exportStorytellers() {
    return this.abraService.exportStorytellersCsv();
  }

  @Get('enquiries')
  @ApiOperation({ summary: 'List contact and partnership enquiries' })
  async listEnquiries(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('enquiryType') enquiryType?: string,
  ) {
    return this.abraService.listEnquiries(
      parsePaginationValue(page, 1, 100000),
      parsePaginationValue(limit, 25, 100),
      enquiryType,
    );
  }

  @Get('enquiries/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="abra-enquiries.csv"')
  @ApiOperation({ summary: 'Export contact enquiries as CSV' })
  async exportEnquiries() {
    return this.abraService.exportEnquiriesCsv();
  }
}
