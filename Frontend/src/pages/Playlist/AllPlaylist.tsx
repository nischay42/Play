import { useEffect, useState} from 'react'
import { useToastContext } from '../../context/ToastContext'
import { getAllPlaylists } from '../../api/playlist.api'
import PlaylistCard from '../../components/channel/PlaylistCard'
import VideoCardSkeleton from '../../components/video/VideoCardSkeleton'
import type { RootState } from '../../app/store'
import { useAppSelector } from '../../app/hooks'

const AllPlaylist = () => {
    const [allPlaylists, setAllPlaylists] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const toast = useToastContext()
    const username  = useAppSelector((state: RootState) => state.auth.user?.username)

    useEffect(() => {
        const fetchPlaylists = async () => {
            setIsLoading(true)
            try {
                const res = await getAllPlaylists({})
                setAllPlaylists(res.data.playlists)                
            } catch (error: any) {
                const errorMessage = error?.response?.data?.message || 'Failed to fetch playlists'
                toast.error(errorMessage)
            } finally {
              setIsLoading(false)
            }
        }
        fetchPlaylists()
    }, [])
        
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 min-w-[80vw] pb-10">
        {isLoading
            ? (
                Array.from({ length: 9 }).map((_, i) => (
                <VideoCardSkeleton key={i} />
            ))
            ) :( <>{allPlaylists && allPlaylists.map((playlist) => (
            <PlaylistCard 
                key={playlist.id}
                thumbnail={playlist.thumbnail}
                videosCount={playlist.videosCount}
                createdAt={playlist.createdAt}
                title={playlist.name}
                isPrivate={playlist?.isPrivate}
                fullname={playlist?.owner?.username === username ? null : playlist?.owner?.fullname}
                username={playlist?.owner?.username === username ? null : playlist?.owner?.username}
                playlistId={playlist.id}
                isUserPlaylist={playlist?.owner?.username === username ? true : false}
            />
        ))}</>)}
    </div>
  )
}

export default AllPlaylist